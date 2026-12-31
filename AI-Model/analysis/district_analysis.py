"""District-wise groundwater aggregation, depletion trend, and scarcity screening.

Aggregates strictly from station-level valid observations (m bgl) and explicitly
reports station counts, observation counts, and date spans for every district.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List

import numpy as np
import pandas as pd

import sys
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from config import CLEANED_DATA_FILE, DISTRICT_REPORT  # noqa: E402


def _classify_trend(slope_m_per_yr: float | None, mean_mbgl: float) -> str:
    if slope_m_per_yr is None:
        return "insufficient_history"
    # Higher m bgl means groundwater is getting deeper (depleting)
    if slope_m_per_yr >= 0.5 or mean_mbgl >= 30.0:
        return "critical_depletion"
    if slope_m_per_yr >= 0.15 or mean_mbgl >= 20.0:
        return "declining"
    if slope_m_per_yr <= -0.15:
        return "improving"
    return "stable"


def run_district_analysis(cleaned_path: Path = CLEANED_DATA_FILE) -> Dict[str, object]:
    if not cleaned_path.exists():
        return {
            "status": "missing_cleaned_data",
            "message": "Run preprocessing/clean_data.py first.",
        }

    df = pd.read_csv(cleaned_path, parse_dates=["acquisition_time"])
    valid = df[df["is_valid_observation"].astype(bool)].copy()
    if valid.empty:
        return {"status": "no_valid_observations", "districts": []}

    valid["year"] = valid["acquisition_time"].dt.year
    districts: List[Dict[str, object]] = []

    for district, dgrp in valid.groupby("district"):
        if not str(district).strip():
            continue
        dgrp = dgrp.sort_values("acquisition_time")
        latest_row = dgrp.iloc[-1]
        earliest_row = dgrp.iloc[0]

        yearly_means = dgrp.groupby("year")["groundwater_level_mbgl"].mean()
        slope = None
        if len(yearly_means) >= 2:
            slope = round(
                float(
                    np.polyfit(
                        yearly_means.index.to_numpy(dtype=float),
                        yearly_means.to_numpy(dtype=float),
                        1,
                    )[0]
                ),
                4,
            )

        mean_val = float(dgrp["groundwater_level_mbgl"].mean())
        total_change = float(
            latest_row["groundwater_level_mbgl"] - earliest_row["groundwater_level_mbgl"]
        )

        # Compute station-level slopes to flag continuous decline
        declining_stations = 0
        station_count = int(dgrp["station_id"].nunique())
        for _, sgrp in dgrp.groupby("station_id"):
            s_yearly = sgrp.groupby("year")["groundwater_level_mbgl"].mean()
            if len(s_yearly) >= 2:
                s_slope = np.polyfit(
                    s_yearly.index.to_numpy(dtype=float),
                    s_yearly.to_numpy(dtype=float),
                    1,
                )[0]
                if s_slope > 0.15:
                    declining_stations += 1

        districts.append(
            {
                "district": str(district),
                "station_count": station_count,
                "observation_count": int(len(dgrp)),
                "declining_station_count": declining_stations,
                "mean_mbgl": round(mean_val, 3),
                "median_mbgl": round(float(dgrp["groundwater_level_mbgl"].median()), 3),
                "min_mbgl": round(float(dgrp["groundwater_level_mbgl"].min()), 3),
                "max_mbgl": round(float(dgrp["groundwater_level_mbgl"].max()), 3),
                "latest_mbgl": round(float(latest_row["groundwater_level_mbgl"]), 3),
                "latest_date": str(latest_row["acquisition_time"].date()),
                "earliest_date": str(earliest_row["acquisition_time"].date()),
                "historical_change_m": round(total_change, 3),
                "annual_depletion_rate_m_per_yr": slope,
                "trend_status": _classify_trend(slope, mean_val),
                "unit": "m bgl",
                "disclaimer": (
                    "District statistics aggregate available monitoring stations and do not "
                    "represent exact groundwater depth at every point within the district."
                ),
            }
        )

    districts.sort(key=lambda item: item["mean_mbgl"], reverse=True)
    report = {
        "status": "ok",
        "unit": "m bgl",
        "district_count": len(districts),
        "critical_districts": [
            d["district"] for d in districts if d["trend_status"] == "critical_depletion"
        ],
        "note": (
            "Higher m bgl values mean deeper groundwater. Positive annual_depletion_rate_m_per_yr "
            "indicates water-table decline."
        ),
        "districts": districts,
    }
    DISTRICT_REPORT.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


if __name__ == "__main__":
    print(json.dumps(run_district_analysis(), indent=2))
