"""Dataset inspection, standardization, validation, and anomaly flagging for groundwater data.

Design principles:
- Accepts CSV, XLSX, and XLS files placed in AI-Model/datasets/.
- Preserves raw original values and source metadata (never overwrites or fabricates readings).
- Never deletes unusual readings automatically; flags them with explicit anomaly reasons
  so domain experts can verify genuine extreme depletion vs sensor/entry errors.
- Enforces Delhi-NCR scope when STRICT_DELHI_NCR=true.
- Never mixes RLMSL (elevation above mean sea level) with m bgl (depth below ground level).
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
import pandas as pd

import sys
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from config import (  # noqa: E402
    CLEANED_DATA_FILE,
    DATA_QUALITY_REPORT,
    DATASETS_DIR,
    DELHI_NCR_DISTRICT_ALIASES,
    DELHI_NCR_STATES,
    GROUNDWATER_PLAUSIBLE_MAX_MBGL,
    GROUNDWATER_PLAUSIBLE_MIN_MBGL,
    PROCESSED_DIR,
    STRICT_DELHI_NCR,
)


# Normalized column alias lookup (lowercased, stripped of punctuation/extra spaces)
COLUMN_ALIASES: Dict[str, List[str]] = {
    "station_name": ["station name", "station", "well name", "site name", "wl_station", "station_id", "site id"],
    "station_code": ["station code", "site code", "wl code", "well id", "station id"],
    "agency": ["agency", "agency name", "department", "source agency", "data source"],
    "state": ["state", "state name", "state_name"],
    "district": ["district", "district name", "district_name"],
    "tehsil": ["tehsil", "taluka", "subdistrict", "sub district"],
    "block": ["block", "block name", "mandal"],
    "village": ["village", "village name", "location"],
    "river_basin": ["river basin", "basin", "basin name", "river"],
    "latitude": ["latitude", "lat", "y"],
    "longitude": ["longitude", "lon", "lng", "long", "x"],
    "rlmsl": ["rlmsl", "rl msl", "rl_msl", "reduced level", "elevation", "msl"],
    "acquisition_time": [
        "data acquisition time",
        "acquisition time",
        "date",
        "observation date",
        "datetime",
        "timestamp",
        "date of measurement",
        "measurement date",
    ],
    "groundwater_level": [
        "groundwater level",
        "ground water level",
        "groundwater level telemetry 6 hourly",
        "groundwater level telemetry",
        "water level",
        "wl",
        "depth to water level",
        "gw level",
        "level m bgl",
        "water level m bgl",
        "dtw",
        "mbgl",
    ],
    "unit": ["unit", "units", "measurement unit"],
}


def _norm_header(name: str) -> str:
    cleaned = re.sub(r"\(.*?\)", " ", str(name).lower())
    cleaned = re.sub(r"[^a-z0-9]+", " ", cleaned).strip()
    return cleaned


def _detect_unit_from_header(raw_header: str) -> str:
    text = str(raw_header).lower()
    if "bgl" in text or "below ground" in text:
        return "m bgl"
    if "meter" in text or "metre" in text:
        return "m bgl"
    if "cm" in text:
        return "cm"
    if "ft" in text or "feet" in text:
        return "ft"
    if "mm" in text:
        return "mm"
    if "rlmsl" in text or "msl" in text:
        return "RLMSL"
    return "unknown"


def _repair_delhi_coords(
    df: pd.DataFrame,
) -> Tuple[pd.DataFrame, List[Dict[str, object]]]:
    """Repair obvious decimal/digit typos in Delhi coordinates while logging every fix."""
    repairs: List[Dict[str, object]] = []
    if "latitude" not in df.columns or "longitude" not in df.columns:
        return df, repairs

    # Case 1: missing decimal point (e.g. 77120175.0 -> 77.120175)
    scaled_mask = df["longitude"].notna() & (df["longitude"] >= 76_000_000) & (df["longitude"] <= 78_000_000)
    if scaled_mask.any():
        for st in df.loc[scaled_mask, "station_name"].unique():
            orig_val = float(df.loc[scaled_mask & (df["station_name"] == st), "longitude"].iloc[0])
            new_val = round(orig_val / 1_000_000.0, 6)
            repairs.append({"station": str(st), "field": "longitude", "from": orig_val, "to": new_val, "reason": "missing_decimal_point"})
        df.loc[scaled_mask, "longitude"] = df.loc[scaled_mask, "longitude"] / 1_000_000.0

    # Case 2: missing leading '7' inside Delhi latitude band (e.g. 7.057178 -> 77.057178)
    lead_mask = (
        df["latitude"].between(28.3, 29.0)
        & df["longitude"].notna()
        & df["longitude"].between(6.5, 8.0)
    )
    if lead_mask.any():
        for st in df.loc[lead_mask, "station_name"].unique():
            orig_val = float(df.loc[lead_mask & (df["station_name"] == st), "longitude"].iloc[0])
            new_val = round(orig_val + 70.0, 6)
            repairs.append({"station": str(st), "field": "longitude", "from": orig_val, "to": new_val, "reason": "missing_leading_7"})
        df.loc[lead_mask, "longitude"] = df.loc[lead_mask, "longitude"] + 70.0

    return df, repairs


def _map_columns(df: pd.DataFrame) -> Tuple[Dict[str, str], Dict[str, str]]:
    """Map raw dataframe column headers to canonical names."""
    mapping: Dict[str, str] = {}
    original_headers: Dict[str, str] = {}
    used_targets = set()

    for col in df.columns:
        norm = _norm_header(col)
        for target, aliases in COLUMN_ALIASES.items():
            if target in used_targets:
                continue
            if norm in aliases or any(norm == a for a in aliases):
                mapping[col] = target
                original_headers[target] = str(col)
                used_targets.add(target)
                break

    return mapping, original_headers


def _standardize_text(value: object) -> str:
    if pd.isna(value):
        return ""
    return re.sub(r"\s+", " ", str(value).strip())


def _canonicalize_district(raw_district: str, raw_state: str = "") -> Tuple[str, bool]:
    norm = re.sub(r"[^a-z0-9]+", " ", raw_district.lower()).strip()
    norm = re.sub(r"\bdistrict\b", "", norm).strip()
    state_norm = raw_state.lower().strip()

    if norm in DELHI_NCR_DISTRICT_ALIASES:
        canonical = DELHI_NCR_DISTRICT_ALIASES[norm]
        # Avoid falsely tagging e.g. "North" district from another state unless state matches
        if state_norm and state_norm not in DELHI_NCR_STATES:
            return canonical, False
        return canonical, True

    if norm:
        return raw_district.title(), False
    return "", False


def _make_station_id(row: pd.Series) -> str:
    code = _standardize_text(row.get("station_code", ""))
    if code:
        return re.sub(r"[^a-zA-Z0-9_-]+", "_", code).upper()
    name = _standardize_text(row.get("station_name", "UNKNOWN"))
    dist = _standardize_text(row.get("district", "UNK"))
    slug = re.sub(r"[^a-zA-Z0-9]+", "_", f"{dist}_{name}").strip("_").upper()
    return slug or "UNKNOWN_STATION"


def _parse_dates(series: pd.Series) -> pd.Series:
    """Parse ISO or Indian DD-MM-YYYY date strings consistently."""
    raw = series.astype(str).str.strip()
    # Try ISO format first when strings start with YYYY-MM-DD
    iso_mask = raw.str.match(r"^\d{4}-\d{1,2}-\d{1,2}")
    parsed = pd.Series(pd.NaT, index=series.index, dtype="datetime64[ns]")
    if iso_mask.any():
        parsed.loc[iso_mask] = pd.to_datetime(raw.loc[iso_mask], errors="coerce")
    if (~iso_mask).any():
        parsed.loc[~iso_mask] = pd.to_datetime(
            raw.loc[~iso_mask], errors="coerce", dayfirst=True
        )
    return parsed


def _convert_to_mbgl(value: float, unit: str) -> Tuple[Optional[float], str]:
    """Convert known depth units to metres below ground level (m bgl)."""
    if pd.isna(value):
        return None, "missing"
    u = unit.lower().strip()
    if u in ("m bgl", "m", "meter", "meters", "metre", "metres"):
        return float(value), "m bgl"
    if u == "cm":
        return float(value) / 100.0, "m bgl (converted from cm)"
    if u == "mm":
        return float(value) / 1000.0, "m bgl (converted from mm)"
    if u == "ft":
        return float(value) * 0.3048, "m bgl (converted from ft)"
    if u == "rlmsl":
        # Never treat elevation RLMSL as depth below ground level
        return None, "unsupported_unit_rlmsl"
    # Unknown unit left numeric ONLY as flagged value so domain user can confirm
    return float(value), "unverified_unit"


def discover_dataset_files(datasets_dir: Path = DATASETS_DIR) -> List[Path]:
    files: List[Path] = []
    if not datasets_dir.exists():
        return files
    for path in sorted(datasets_dir.rglob("*")):
        if not path.is_file():
            continue
        if "processed" in path.parts or "weather_cache" in path.parts:
            continue
        if path.suffix.lower() in {".csv", ".xlsx", ".xls"}:
            files.append(path)
    return files


def load_raw_file(path: Path) -> pd.DataFrame:
    if path.suffix.lower() == ".csv":
        return pd.read_csv(path, low_memory=False)
    return pd.read_excel(path)


def flag_anomalies(df: pd.DataFrame) -> pd.DataFrame:
    """Flag physically implausible or statistically extreme readings without deleting them."""
    reasons = pd.Series("", index=df.index, dtype="object")

    vals = df["groundwater_level_mbgl"]
    below_min = vals.notna() & (vals < GROUNDWATER_PLAUSIBLE_MIN_MBGL)
    above_max = vals.notna() & (vals > GROUNDWATER_PLAUSIBLE_MAX_MBGL)

    reasons.loc[below_min] = (
        reasons.loc[below_min] + f"below_{GROUNDWATER_PLAUSIBLE_MIN_MBGL}_mbgl;"
    )
    reasons.loc[above_max] = (
        reasons.loc[above_max] + f"above_{GROUNDWATER_PLAUSIBLE_MAX_MBGL}_mbgl;"
    )

    # Station-scoped IQR check (only where >= 8 observations exist)
    for _, grp in df.groupby("station_id"):
        valid = grp["groundwater_level_mbgl"].dropna()
        if len(valid) < 8:
            continue
        q1, q3 = valid.quantile(0.25), valid.quantile(0.75)
        iqr = q3 - q1
        if iqr <= 0:
            continue
        lower = q1 - 2.5 * iqr
        upper = q3 + 2.5 * iqr
        outliers = grp.index[
            grp["groundwater_level_mbgl"].notna()
            & ((grp["groundwater_level_mbgl"] < lower) | (grp["groundwater_level_mbgl"] > upper))
        ]
        reasons.loc[outliers] = reasons.loc[outliers] + "station_iqr_outlier;"

    unverified = df["unit_verification"] == "unverified_unit"
    reasons.loc[unverified] = reasons.loc[unverified] + "unverified_unit;"

    df["anomaly_reason"] = reasons.str.strip(";")
    df["is_anomaly"] = df["anomaly_reason"] != ""
    return df


def clean_datasets(
    datasets_dir: Path = DATASETS_DIR,
    strict_delhi_ncr: bool = STRICT_DELHI_NCR,
) -> Dict[str, object]:
    """Run complete cleaning pipeline across all files in datasets_dir."""
    files = discover_dataset_files(datasets_dir)
    if not files:
        report = {
            "status": "no_datasets_found",
            "message": (
                f"No CSV or Excel groundwater datasets found in {datasets_dir}. "
                "Place CGWB / India-WRIS files inside AI-Model/datasets/ and rerun."
            ),
            "files_scanned": 0,
            "strict_delhi_ncr": strict_delhi_ncr,
        }
        DATA_QUALITY_REPORT.write_text(json.dumps(report, indent=2), encoding="utf-8")
        return report

    frames: List[pd.DataFrame] = []
    file_summaries: List[Dict[str, object]] = []

    for path in files:
        raw_df = load_raw_file(path)
        col_map, orig_headers = _map_columns(raw_df)

        if "groundwater_level" not in orig_headers or "acquisition_time" not in orig_headers:
            file_summaries.append(
                {
                    "file": path.name,
                    "status": "skipped_missing_required_columns",
                    "rows": int(len(raw_df)),
                    "raw_columns": list(raw_df.columns),
                    "mapped_columns": col_map,
                }
            )
            continue

        renamed = raw_df.rename(columns=col_map).copy()
        header_unit = _detect_unit_from_header(orig_headers["groundwater_level"])

        # Preserve raw metadata explicitly
        renamed["source_file"] = path.name
        renamed["raw_station_name"] = renamed.get("station_name", pd.Series("", index=renamed.index))
        renamed["raw_district"] = renamed.get("district", pd.Series("", index=renamed.index))
        renamed["raw_groundwater_level"] = renamed["groundwater_level"]

        if "unit" in renamed.columns:
            renamed["unit_raw"] = renamed["unit"].fillna(header_unit).astype(str).str.strip()
        else:
            renamed["unit_raw"] = header_unit

        frames.append(renamed)
        file_summaries.append(
            {
                "file": path.name,
                "status": "loaded",
                "rows": int(len(raw_df)),
                "dtypes": {str(k): str(v) for k, v in raw_df.dtypes.items()},
                "missing_values": {str(k): int(v) for k, v in raw_df.isna().sum().items()},
                "mapped_columns": col_map,
                "detected_unit": header_unit,
            }
        )

    if not frames:
        report = {
            "status": "no_valid_datasets",
            "message": "Found files in datasets/, but none contained recognizable date and groundwater level columns.",
            "files": file_summaries,
        }
        DATA_QUALITY_REPORT.write_text(json.dumps(report, indent=2), encoding="utf-8")
        return report

    combined = pd.concat(frames, ignore_index=True, sort=False)
    total_raw_rows = int(len(combined))

    # Ensure optional metadata columns exist
    for opt in ("station_name", "station_code", "agency", "state", "district", "tehsil", "block", "village", "river_basin"):
        if opt not in combined.columns:
            combined[opt] = ""
        combined[opt] = combined[opt].map(_standardize_text)

    for num_col in ("latitude", "longitude", "rlmsl"):
        if num_col in combined.columns:
            combined[num_col] = pd.to_numeric(combined[num_col], errors="coerce")
        else:
            combined[num_col] = np.nan

    # Standardize district names & tag Delhi-NCR membership
    dist_info = combined.apply(
        lambda r: _canonicalize_district(r["district"], r["state"]), axis=1
    )
    combined["district"] = [x[0] for x in dist_info]
    combined["is_delhi_ncr"] = [x[1] for x in dist_info]

    outside_ncr_rows = int((~combined["is_delhi_ncr"]).sum())
    if strict_delhi_ncr:
        combined = combined[combined["is_delhi_ncr"]].copy()

    # Standardize station names & deterministic station_id
    combined["station_name"] = combined["station_name"].str.title()
    combined["station_id"] = combined.apply(_make_station_id, axis=1)

    # Repair obvious decimal/digit longitude typos inside Delhi latitude band
    combined, coord_repairs = _repair_delhi_coords(combined)

    # Parse dates consistently
    combined["acquisition_time"] = _parse_dates(combined["acquisition_time"])
    invalid_dates = int(combined["acquisition_time"].isna().sum())

    # Convert groundwater levels safely while keeping raw values
    combined["groundwater_level_num"] = pd.to_numeric(
        combined["groundwater_level"], errors="coerce"
    )
    converted = combined.apply(
        lambda r: _convert_to_mbgl(r["groundwater_level_num"], r["unit_raw"]),
        axis=1,
    )
    combined["groundwater_level_mbgl"] = [c[0] for c in converted]
    combined["unit_verification"] = [c[1] for c in converted]
    combined["measurement_unit"] = "m bgl"

    # Sort chronologically per station
    combined = combined.sort_values(
        ["station_id", "acquisition_time", "source_file"],
        kind="mergesort",
        na_position="last",
    ).reset_index(drop=True)

    # Identify exact duplicates on (station_id, acquisition_time, groundwater_level_mbgl)
    dup_mask = combined.duplicated(
        subset=["station_id", "acquisition_time", "groundwater_level_mbgl"],
        keep="first",
    )
    duplicate_rows = int(dup_mask.sum())
    combined = combined[~dup_mask].copy()

    # Flag telemetry placeholder zeros and sentinel/out-of-range error codes
    vals_raw = combined["groundwater_level_mbgl"]
    is_zero = vals_raw == 0.0
    is_sentinel_999 = vals_raw.abs() == 999.0
    is_extreme = vals_raw.notna() & (vals_raw.abs() > GROUNDWATER_PLAUSIBLE_MAX_MBGL) & (~is_sentinel_999)

    sentinel_counts = {
        "zero_placeholder_rows": int(is_zero.sum()),
        "sentinel_999_rows": int(is_sentinel_999.sum()),
        "extreme_abs_gt_150_rows": int(is_extreme.sum()),
    }

    # Normalize per-station sign convention:
    # Some Delhi SW GW DWLR stations log depth below ground as negative values
    # (and some switched from uncalibrated positive ~24-26 to negative depth on 2023-09-21).
    sign_conventions: Dict[str, str] = {}
    pre_cal_jump_mask = pd.Series(False, index=combined.index)
    plausible_nz = (~is_zero) & (~is_sentinel_999) & (~is_extreme) & vals_raw.notna()

    for st_id, idx in combined.groupby("station_id").groups.items():
        st_nz = combined.loc[idx, "groundwater_level_mbgl"][plausible_nz.loc[idx]]
        if st_nz.empty:
            sign_conventions[str(st_id)] = "no_valid_nonzero_readings"
            continue
        med_val = float(st_nz.median())
        if med_val < 0:
            sign_conventions[str(st_id)] = "negated_negative_depth_to_mbgl"
            # Flag large positive jumps (> +5.0) before calibration flip as invalid
            jump_idx = st_nz.index[st_nz > 5.0]
            if len(jump_idx) > 0:
                pre_cal_jump_mask.loc[jump_idx] = True
            # Convert remaining valid negative / near-zero artesian values via negation
            conv_idx = st_nz.index[st_nz <= 5.0]
            combined.loc[conv_idx, "groundwater_level_mbgl"] = -combined.loc[conv_idx, "groundwater_level_mbgl"]
        else:
            sign_conventions[str(st_id)] = "positive_depth_mbgl"

    sentinel_counts["pre_calibration_positive_jump_rows"] = int(pre_cal_jump_mask.sum())

    # Flag anomalies without deleting them
    combined = flag_anomalies(combined)

    # Append telemetry quality reasons cleanly
    for mask, tag in (
        (is_zero, "zero_placeholder_missing_telemetry"),
        (is_sentinel_999, "sentinel_999_error"),
        (is_extreme, "extreme_sensor_spike"),
        (pre_cal_jump_mask, "pre_calibration_positive_jump"),
    ):
        if mask.any():
            combined.loc[mask, "anomaly_reason"] = (
                combined.loc[mask, "anomaly_reason"].astype(str) + ";" + tag
            ).str.strip(";")
            combined.loc[mask, "is_anomaly"] = True

    # Valid observations exclude missing dates/levels, placeholder zeros, sentinel 999s,
    # extreme sensor spikes (>150m), and pre-calibration datum jumps
    combined["is_valid_observation"] = (
        combined["acquisition_time"].notna()
        & combined["groundwater_level_mbgl"].notna()
        & (~is_zero)
        & (~is_sentinel_999)
        & (~is_extreme)
        & (~pre_cal_jump_mask)
        & (combined["groundwater_level_mbgl"] >= GROUNDWATER_PLAUSIBLE_MIN_MBGL)
        & (combined["groundwater_level_mbgl"] <= GROUNDWATER_PLAUSIBLE_MAX_MBGL)
    )

    combined["year"] = combined["acquisition_time"].dt.year
    combined["month"] = combined["acquisition_time"].dt.month

    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    valid_raw = combined[combined["is_valid_observation"]].copy()

    # Check raw spacing; if sub-daily telemetry (median gap < 0.9 day), aggregate to daily median
    # so EDA, Open-Meteo weather enrichment, MongoDB sync, and 7d/15d/30d horizons are crisp & leak-free.
    raw_gaps = (
        valid_raw.sort_values(["station_id", "acquisition_time"])
        .groupby("station_id")["acquisition_time"]
        .diff()
        .dt.total_seconds()
        .div(86400.0)
        .dropna()
    )
    raw_median_gap = float(raw_gaps.median()) if not raw_gaps.empty else None
    aggregated_to_daily = raw_median_gap is not None and raw_median_gap < 0.9

    if aggregated_to_daily:
        valid_raw["obs_date"] = valid_raw["acquisition_time"].dt.normalize()
        daily_df = (
            valid_raw.groupby(["station_id", "obs_date"], as_index=False)
            .agg(
                station_name=("station_name", "first"),
                agency=("agency", "first"),
                state=("state", "first"),
                district=("district", "first"),
                tehsil=("tehsil", "first"),
                block=("block", "first"),
                village=("village", "first"),
                river_basin=("river_basin", "first"),
                latitude=("latitude", "median"),
                longitude=("longitude", "median"),
                rlmsl=("rlmsl", "median"),
                groundwater_level_mbgl=("groundwater_level_mbgl", "median"),
                raw_groundwater_level=("raw_groundwater_level", "median"),
                unit_raw=("unit_raw", "first"),
                unit_verification=("unit_verification", "first"),
                measurement_unit=("measurement_unit", "first"),
                source_file=("source_file", "first"),
                is_anomaly=("is_anomaly", "any"),
                anomaly_reason=("anomaly_reason", lambda s: ";".join(sorted({x for x in s if str(x).strip()}))),
                readings_aggregated=("groundwater_level_mbgl", "count"),
            )
            .rename(columns={"obs_date": "acquisition_time"})
        )
        daily_df["is_valid_observation"] = True
        daily_df["year"] = daily_df["acquisition_time"].dt.year
        daily_df["month"] = daily_df["acquisition_time"].dt.month
        daily_df = daily_df.sort_values(["station_id", "acquisition_time"]).reset_index(drop=True)
        daily_df.to_csv(CLEANED_DATA_FILE, index=False)
        valid_df = daily_df
    else:
        combined.to_csv(CLEANED_DATA_FILE, index=False)
        valid_df = valid_raw

    monthly_summary = (
        valid_df.groupby(["station_id", "station_name", "district", "year", "month"], dropna=False)
        .agg(
            observations=("groundwater_level_mbgl", "count"),
            mean_mbgl=("groundwater_level_mbgl", "mean"),
            median_mbgl=("groundwater_level_mbgl", "median"),
            min_mbgl=("groundwater_level_mbgl", "min"),
            max_mbgl=("groundwater_level_mbgl", "max"),
            anomaly_count=("is_anomaly", "sum"),
        )
        .reset_index()
    )
    monthly_summary.to_csv(PROCESSED_DIR / "monthly_station_summary.csv", index=False)

    district_yearly = (
        valid_df.groupby(["district", "year"], dropna=False)
        .agg(
            station_count=("station_id", "nunique"),
            observations=("groundwater_level_mbgl", "count"),
            mean_mbgl=("groundwater_level_mbgl", "mean"),
            median_mbgl=("groundwater_level_mbgl", "median"),
            min_mbgl=("groundwater_level_mbgl", "min"),
            max_mbgl=("groundwater_level_mbgl", "max"),
        )
        .reset_index()
    )
    district_yearly.to_csv(PROCESSED_DIR / "district_yearly_summary.csv", index=False)

    gaps = (
        valid_df.sort_values(["station_id", "acquisition_time"])
        .groupby("station_id")["acquisition_time"]
        .diff()
        .dt.total_seconds()
        .div(86400.0)
        .dropna()
    )

    suspect_coords = (
        valid_df[
            valid_df["latitude"].notna()
            & valid_df["longitude"].notna()
            & ((valid_df["longitude"] > 77.38) | (valid_df["longitude"] < 76.82))
        ][["station_id", "station_name", "latitude", "longitude"]]
        .drop_duplicates()
        .to_dict(orient="records")
    )

    report = {
        "status": "ok",
        "strict_delhi_ncr": strict_delhi_ncr,
        "files": file_summaries,
        "total_raw_rows": total_raw_rows,
        "rows_excluded_outside_delhi_ncr": outside_ncr_rows if strict_delhi_ncr else 0,
        "duplicate_rows_removed": duplicate_rows,
        "invalid_date_rows": invalid_dates,
        "sentinel_and_error_counts": sentinel_counts,
        "coordinate_repairs": coord_repairs,
        "suspect_coordinates_preserved": suspect_coords,
        "sign_conventions_summary": {
            "negated_negative_depth_stations": sum(1 for v in sign_conventions.values() if v == "negated_negative_depth_to_mbgl"),
            "positive_depth_stations": sum(1 for v in sign_conventions.values() if v == "positive_depth_mbgl"),
            "stations_with_no_valid_readings": sum(1 for v in sign_conventions.values() if v == "no_valid_nonzero_readings"),
        },
        "raw_median_gap_days": round(raw_median_gap, 3) if raw_median_gap is not None else None,
        "aggregated_to_daily": aggregated_to_daily,
        "raw_valid_observations": int(len(valid_raw)),
        "cleaned_rows": int(len(valid_df)),
        "valid_observations": int(len(valid_df)),
        "flagged_anomaly_rows_preserved": int(valid_df["is_anomaly"].sum()),
        "unique_stations": int(valid_df["station_id"].nunique()) if not valid_df.empty else 0,
        "unique_districts": int(valid_df["district"].nunique()) if not valid_df.empty else 0,
        "date_range": {
            "start": str(valid_df["acquisition_time"].min().date()) if not valid_df.empty else None,
            "end": str(valid_df["acquisition_time"].max().date()) if not valid_df.empty else None,
        },
        "observation_gap_days": {
            "median": round(float(gaps.median()), 2) if not gaps.empty else None,
            "p25": round(float(gaps.quantile(0.25)), 2) if not gaps.empty else None,
            "p75": round(float(gaps.quantile(0.75)), 2) if not gaps.empty else None,
        },
        "unit_verification_counts": {
            str(k): int(v) for k, v in valid_df["unit_verification"].value_counts().items()
        },
        "output_file": str(CLEANED_DATA_FILE),
    }

    DATA_QUALITY_REPORT.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


if __name__ == "__main__":
    result = clean_datasets()
    print(json.dumps(result, indent=2))
