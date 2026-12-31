"""Leak-free, station-scoped feature engineering and forecast horizon eligibility checks.

Important modelling safeguards:
- Every historical groundwater feature uses ONLY prior observations from the SAME station.
- Future observations are NEVER used as inputs for past predictions.
- Multi-day horizons (7d, 15d, 30d) are ONLY constructed when the actual observation
  frequency supports matching real targets within the configured tolerance window.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import pandas as pd

import sys
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from config import (  # noqa: E402
    CLEANED_DATA_FILE,
    FEATURES_FILE,
    HORIZON_SPECS,
    PROCESSED_DIR,
    WEATHER_ENRICHED_FILE,
)


SEASON_MAP = {
    12: 0, 1: 0, 2: 0,          # Winter
    3: 1, 4: 1, 5: 1,           # Pre-monsoon (summer)
    6: 2, 7: 2, 8: 2, 9: 2,     # Monsoon
    10: 3, 11: 3,               # Post-monsoon
}

BASE_FEATURE_COLUMNS = [
    "latitude",
    "longitude",
    "rlmsl",
    "station_code_id",
    "district_code_id",
    "month",
    "year",
    "day_of_year",
    "month_sin",
    "month_cos",
    "season_code",
    "gw_lag_1",
    "gw_lag_2",
    "gw_lag_3",
    "gw_delta_1",
    "gw_rolling_mean_3",
    "gw_rolling_std_3",
    "days_since_prev_obs",
    "station_hist_slope_m_per_yr",
]

WEATHER_FEATURE_COLUMNS = [
    "rainfall_30d_mm",
    "rainfall_60d_mm",
    "rainfall_90d_mm",
    "temp_mean_30d_c",
    "humidity_mean_30d_pct",
]


def _causal_slope_series(times: pd.Series, values: pd.Series) -> pd.Series:
    """Compute expanding linear slope (m/yr) using only prior observations."""
    t_days = (times - times.iloc[0]).dt.total_seconds() / 86400.0
    out = np.full(len(values), np.nan, dtype=float)
    x_arr = t_days.to_numpy(dtype=float)
    y_arr = values.to_numpy(dtype=float)

    for i in range(3, len(values)):
        # Use strictly past points [0 .. i-1]
        x = x_arr[:i]
        y = y_arr[:i]
        valid = np.isfinite(x) & np.isfinite(y)
        if valid.sum() < 3:
            continue
        span = x[valid][-1] - x[valid][0]
        if span < 30:  # Need at least 30 days of history for a stable slope
            continue
        slope_per_day = np.polyfit(x[valid], y[valid], 1)[0]
        out[i] = slope_per_day * 365.25

    return pd.Series(out, index=values.index)


def build_base_features(df: pd.DataFrame) -> Tuple[pd.DataFrame, List[str]]:
    """Build strictly causal station-scoped features."""
    work = df[df["is_valid_observation"].astype(bool)].copy()
    work["acquisition_time"] = pd.to_datetime(work["acquisition_time"])
    work = work.sort_values(["station_id", "acquisition_time"]).reset_index(drop=True)

    # Stable categorical codes
    work["station_code_id"] = work["station_id"].astype("category").cat.codes
    work["district_code_id"] = work["district"].astype("category").cat.codes

    work["month"] = work["acquisition_time"].dt.month
    work["year"] = work["acquisition_time"].dt.year
    work["day_of_year"] = work["acquisition_time"].dt.dayofyear
    work["month_sin"] = np.sin(2 * np.pi * work["month"] / 12.0)
    work["month_cos"] = np.cos(2 * np.pi * work["month"] / 12.0)
    work["season_code"] = work["month"].map(SEASON_MAP).fillna(0).astype(int)

    # Station-scoped lag and trend features (strictly causal)
    grp = work.groupby("station_id", sort=False)
    work["gw_lag_1"] = grp["groundwater_level_mbgl"].shift(1)
    work["gw_lag_2"] = grp["groundwater_level_mbgl"].shift(2)
    work["gw_lag_3"] = grp["groundwater_level_mbgl"].shift(3)
    work["gw_delta_1"] = work["gw_lag_1"] - work["gw_lag_2"]

    work["gw_rolling_mean_3"] = grp["groundwater_level_mbgl"].transform(
        lambda s: s.shift(1).rolling(3, min_periods=1).mean()
    )
    work["gw_rolling_std_3"] = grp["groundwater_level_mbgl"].transform(
        lambda s: s.shift(1).rolling(3, min_periods=2).std()
    )
    work["days_since_prev_obs"] = grp["acquisition_time"].diff().dt.total_seconds().div(86400.0)

    slope_parts = []
    for _, sgrp in work.groupby("station_id", sort=False):
        slope_parts.append(
            _causal_slope_series(sgrp["acquisition_time"], sgrp["groundwater_level_mbgl"])
        )
    work["station_hist_slope_m_per_yr"] = (
        pd.concat(slope_parts).reindex(work.index) if slope_parts else np.nan
    )

    feature_cols = list(BASE_FEATURE_COLUMNS)
    for wcol in WEATHER_FEATURE_COLUMNS:
        if wcol in work.columns and work[wcol].notna().sum() > 0:
            feature_cols.append(wcol)

    return work, feature_cols


def build_horizon_dataset(
    featured: pd.DataFrame, horizon_key: str
) -> Tuple[pd.DataFrame, Dict[str, object]]:
    """Build supervised target pairs for a specific forecast horizon."""
    spec = HORIZON_SPECS[horizon_key]
    eligible_meta: Dict[str, object] = {"horizon": horizon_key, "eligible": False}

    # Compute real median gap across stations
    gaps = featured["days_since_prev_obs"].dropna()
    median_gap = float(gaps.median()) if not gaps.empty else None
    eligible_meta["dataset_median_gap_days"] = (
        round(median_gap, 2) if median_gap is not None else None
    )

    if horizon_key == "next_observation":
        ds = featured.copy()
        grp = ds.groupby("station_id", sort=False)
        ds["target_mbgl"] = grp["groundwater_level_mbgl"].shift(-1)
        ds["target_date"] = grp["acquisition_time"].shift(-1)
        ds["target_gap_days"] = (
            (ds["target_date"] - ds["acquisition_time"]).dt.total_seconds().div(86400.0)
        )
        # Current level is valid at prediction time t when predicting t+1
        ds["latest_mbgl_at_origin"] = ds["groundwater_level_mbgl"]
        ds = ds.dropna(subset=["target_mbgl", "gw_lag_1"]).reset_index(drop=True)
        eligible_meta["sample_count"] = int(len(ds))
        eligible_meta["eligible"] = len(ds) >= spec["min_samples"]
        if not eligible_meta["eligible"]:
            eligible_meta["reason"] = (
                f"Need >= {spec['min_samples']} valid rows with prior history; found {len(ds)}."
            )
        return ds, eligible_meta

    # Fixed-calendar horizon (7d, 15d, 30d)
    days = spec["days"]
    tol = spec["tolerance_days"]
    if median_gap is None or median_gap > spec["max_median_gap_days"]:
        eligible_meta["sample_count"] = 0
        eligible_meta["reason"] = (
            f"Dataset median gap ({eligible_meta['dataset_median_gap_days']}d) exceeds "
            f"supported threshold ({spec['max_median_gap_days']}d) for {horizon_key} forecasts."
        )
        return pd.DataFrame(), eligible_meta

    matched_parts = []
    for station_id, sgrp in featured.groupby("station_id", sort=False):
        sgrp = sgrp.sort_values("acquisition_time").copy()
        left = sgrp.copy()
        left["query_date"] = left["acquisition_time"] + pd.Timedelta(days=days)
        right = sgrp[["acquisition_time", "groundwater_level_mbgl"]].rename(
            columns={
                "acquisition_time": "target_date",
                "groundwater_level_mbgl": "target_mbgl",
            }
        )
        merged = pd.merge_asof(
            left.sort_values("query_date"),
            right.sort_values("target_date"),
            left_on="query_date",
            right_on="target_date",
            direction="nearest",
            tolerance=pd.Timedelta(days=tol),
        )
        merged["latest_mbgl_at_origin"] = merged["groundwater_level_mbgl"]
        merged["target_gap_days"] = (
            (merged["target_date"] - merged["acquisition_time"])
            .dt.total_seconds()
            .div(86400.0)
        )
        merged = merged.dropna(subset=["target_mbgl", "gw_lag_1"])
        if not merged.empty:
            matched_parts.append(merged)

    ds = (
        pd.concat(matched_parts, ignore_index=True)
        if matched_parts
        else pd.DataFrame()
    )
    eligible_meta["sample_count"] = int(len(ds))
    eligible_meta["eligible"] = len(ds) >= spec["min_samples"]
    if not eligible_meta["eligible"]:
        eligible_meta["reason"] = (
            f"Need >= {spec['min_samples']} matched {horizon_key} pairs (±{tol}d); found {len(ds)}."
        )
    return ds, eligible_meta


def run_feature_engineering() -> Dict[str, object]:
    source = WEATHER_ENRICHED_FILE if WEATHER_ENRICHED_FILE.exists() else CLEANED_DATA_FILE
    if not source.exists():
        return {
            "status": "missing_cleaned_data",
            "message": "Run preprocessing/clean_data.py first.",
        }

    df = pd.read_csv(source, parse_dates=["acquisition_time"])
    featured, feature_cols = build_base_features(df)

    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    featured.to_csv(FEATURES_FILE, index=False)

    eligibility: Dict[str, object] = {}
    for h_key in HORIZON_SPECS:
        ds, meta = build_horizon_dataset(featured, h_key)
        eligibility[h_key] = meta
        if meta["eligible"]:
            ds.to_csv(PROCESSED_DIR / f"horizon_{h_key}.csv", index=False)

    summary = {
        "status": "ok",
        "source_file": str(source),
        "feature_rows": int(len(featured)),
        "feature_columns": feature_cols,
        "horizon_eligibility": eligibility,
        "output_file": str(FEATURES_FILE),
    }
    (PROCESSED_DIR / "feature_summary.json").write_text(
        json.dumps(summary, indent=2), encoding="utf-8"
    )
    return summary


if __name__ == "__main__":
    print(json.dumps(run_feature_engineering(), indent=2))
