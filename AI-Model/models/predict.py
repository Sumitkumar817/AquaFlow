"""Inference engine for nearest-station lookup and real model groundwater predictions.

Never fabricates groundwater readings or random forecasts:
- If no trained model artifact exists -> status="model_not_trained"
- If requested horizon was not validated -> status="horizon_unsupported"
- If no monitoring station lies within MAX_STATION_DISTANCE_KM -> status="no_nearby_station"
"""

from __future__ import annotations

import datetime as dt
import json
import math
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd

import sys
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from config import (  # noqa: E402
    ARTIFACTS_DIR,
    CLEANED_DATA_FILE,
    FEATURES_FILE,
    HORIZON_SPECS,
    MAX_STATION_DISTANCE_KM,
    MODEL_METADATA_FILE,
)


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


class GroundwaterPredictor:
    def __init__(self) -> None:
        self.metadata: Dict[str, object] = {}
        self.models: Dict[str, Dict[str, object]] = {}
        self.history_df: Optional[pd.DataFrame] = None
        self.stations: List[Dict[str, object]] = []
        self.reload()

    def reload(self) -> None:
        self.models = {}
        self.metadata = {}
        self.history_df = None
        self.stations = []

        if MODEL_METADATA_FILE.exists():
            self.metadata = json.loads(MODEL_METADATA_FILE.read_text(encoding="utf-8"))
            for h_key, h_meta in self.metadata.get("horizons", {}).items():
                if h_meta.get("status") == "trained":
                    model_path = Path(h_meta.get("model_path", ARTIFACTS_DIR / f"groundwater_model_{h_key}.joblib"))
                    if model_path.exists():
                        self.models[h_key] = joblib.load(model_path)

        source = FEATURES_FILE if FEATURES_FILE.exists() else CLEANED_DATA_FILE
        if source.exists():
            df = pd.read_csv(source, parse_dates=["acquisition_time"])
            valid = df[df["is_valid_observation"].astype(bool)].copy()
            valid = valid.sort_values(["station_id", "acquisition_time"])
            self.history_df = valid

            for st_id, grp in valid.groupby("station_id"):
                latest = grp.iloc[-1]
                lat = float(latest["latitude"]) if pd.notna(latest.get("latitude")) else None
                lon = float(latest["longitude"]) if pd.notna(latest.get("longitude")) else None
                self.stations.append(
                    {
                        "station_id": str(st_id),
                        "station_name": str(latest.get("station_name", st_id)),
                        "district": str(latest.get("district", "")),
                        "state": str(latest.get("state", "")),
                        "agency": str(latest.get("agency", "")),
                        "latitude": lat,
                        "longitude": lon,
                        "latest_actual_mbgl": round(float(latest["groundwater_level_mbgl"]), 3),
                        "latest_observation_date": str(latest["acquisition_time"].date()),
                        "observation_count": int(len(grp)),
                        "unit": "m bgl",
                    }
                )

    def find_nearest_station(
        self,
        latitude: float,
        longitude: float,
        station_id: Optional[str] = None,
    ) -> Tuple[Optional[Dict[str, object]], Optional[float]]:
        if station_id:
            for st in self.stations:
                if st["station_id"] == station_id:
                    dist = None
                    if st["latitude"] is not None and st["longitude"] is not None:
                        dist = haversine_km(latitude, longitude, st["latitude"], st["longitude"])
                    return st, dist
            return None, None

        best_st = None
        best_dist = float("inf")
        for st in self.stations:
            if st["latitude"] is None or st["longitude"] is None:
                continue
            d = haversine_km(latitude, longitude, st["latitude"], st["longitude"])
            if d < best_dist:
                best_dist = d
                best_st = st

        if best_st is None or best_dist > MAX_STATION_DISTANCE_KM:
            return None, None if best_st is None else round(best_dist, 2)
        return best_st, round(best_dist, 2)

    def predict(
        self,
        latitude: float,
        longitude: float,
        horizon: str = "next_observation",
        station_id: Optional[str] = None,
        weather_overrides: Optional[Dict[str, float]] = None,
    ) -> Dict[str, object]:
        if horizon not in HORIZON_SPECS:
            return {
                "status": "invalid_horizon",
                "message": f"Supported horizons are: {', '.join(HORIZON_SPECS.keys())}.",
                "predicted_level_mbgl": None,
                "unit": "m bgl",
            }

        if not self.models:
            return {
                "status": "model_not_trained",
                "message": (
                    "No trained groundwater model is available yet. Add real CGWB/India-WRIS "
                    "CSV/XLSX datasets to AI-Model/datasets/ and run AI-Model/run_pipeline.py."
                ),
                "forecast_horizon": horizon,
                "predicted_level_mbgl": None,
                "unit": "m bgl",
                "is_ai_prediction": False,
            }

        if horizon not in self.models:
            h_meta = self.metadata.get("horizons", {}).get(horizon, {})
            return {
                "status": "horizon_unsupported",
                "message": h_meta.get(
                    "reason",
                    f"Forecast horizon '{horizon}' is not supported by the current dataset.",
                ),
                "forecast_horizon": horizon,
                "predicted_level_mbgl": None,
                "unit": "m bgl",
                "is_ai_prediction": False,
            }

        station, distance_km = self.find_nearest_station(latitude, longitude, station_id)
        if station is None:
            return {
                "status": "no_nearby_station",
                "message": (
                    f"No verified monitoring station found within {MAX_STATION_DISTANCE_KM} km "
                    "of the requested location. Spatial prediction is disabled until validated."
                ),
                "forecast_horizon": horizon,
                "nearest_distance_km": distance_km,
                "predicted_level_mbgl": None,
                "unit": "m bgl",
                "is_ai_prediction": False,
            }

        if self.history_df is None:
            return {
                "status": "missing_station_history",
                "message": "Station observation history is not loaded.",
                "predicted_level_mbgl": None,
                "unit": "m bgl",
            }

        bundle = self.models[horizon]
        model = bundle["model"]
        feature_cols: List[str] = bundle["feature_columns"]
        half_width = bundle.get("uncertainty_90_half_width_mbgl")

        sgrp = self.history_df[self.history_df["station_id"] == station["station_id"]].sort_values(
            "acquisition_time"
        )
        latest = sgrp.iloc[-1].to_dict()
        row_data: Dict[str, object] = dict(latest)
        row_data["latest_mbgl_at_origin"] = float(latest["groundwater_level_mbgl"])

        if weather_overrides:
            for k, v in weather_overrides.items():
                if v is not None:
                    row_data[k] = float(v)

        X_input = pd.DataFrame([{col: row_data.get(col, np.nan) for col in feature_cols}])
        pred_mbgl = float(model.predict(X_input)[0])

        latest_date = pd.to_datetime(latest["acquisition_time"]).date()
        days_ahead = HORIZON_SPECS[horizon]["days"]
        forecast_date = (
            str(latest_date + dt.timedelta(days=days_ahead)) if days_ahead else None
        )

        # Recent station history (actual govt measurements) for separate chart series
        recent = sgrp.tail(12)
        history_series = [
            {
                "date": str(r["acquisition_time"].date()),
                "actual_mbgl": round(float(r["groundwater_level_mbgl"]), 3),
                "is_anomaly": bool(r.get("is_anomaly", False)),
            }
            for _, r in recent.iterrows()
        ]

        # Real station-scoped deflection & hydrology analytics strictly from the CSV
        levels = sgrp["groundwater_level_mbgl"].to_numpy(dtype=float)
        times = pd.to_datetime(sgrp["acquisition_time"])
        latest_val = float(latest["groundwater_level_mbgl"])
        hist_mean = float(np.mean(levels))
        hist_median = float(np.median(levels))
        hist_min = float(np.min(levels))
        hist_max = float(np.max(levels))
        depth_anomaly = latest_val - hist_mean  # positive => deeper than normal

        months = times.dt.month
        pre_monsoon = sgrp[months.isin([4, 5])]["groundwater_level_mbgl"]
        post_monsoon = sgrp[months.isin([10, 11])]["groundwater_level_mbgl"]
        pre_mean = float(pre_monsoon.mean()) if len(pre_monsoon) >= 3 else None
        post_mean = float(post_monsoon.mean()) if len(post_monsoon) >= 3 else None
        monsoon_recovery = (
            round(pre_mean - post_mean, 3)
            if pre_mean is not None and post_mean is not None
            else None
        )

        # Linear depletion slope (m/yr) when station spans >= 90 days
        span_days = float((times.iloc[-1] - times.iloc[0]).total_seconds() / 86400.0)
        slope_m_per_yr = None
        if span_days >= 90 and len(sgrp) >= 15:
            x_days = (times - times.iloc[0]).dt.total_seconds().to_numpy(dtype=float) / 86400.0
            slope_m_per_yr = round(float(np.polyfit(x_days, levels, 1)[0] * 365.25), 4)

        years_to_20m = (
            round((20.0 - latest_val) / slope_m_per_yr, 1)
            if slope_m_per_yr is not None and slope_m_per_yr > 0.05 and latest_val < 20.0
            else None
        )
        years_to_30m = (
            round((30.0 - latest_val) / slope_m_per_yr, 1)
            if slope_m_per_yr is not None and slope_m_per_yr > 0.05 and latest_val < 30.0
            else None
        )

        anomaly_count = int(sgrp["is_anomaly"].astype(bool).sum()) if "is_anomaly" in sgrp.columns else 0
        days_since_last_obs = int((dt.date.today() - latest_date).days)
        st_lon = station.get("longitude")
        coord_warning = (
            "Station longitude is east of typical NCT Delhi bounds (77.38°E); verify raw CSV coordinate."
            if isinstance(st_lon, (int, float)) and st_lon > 77.38
            else None
        )

        h_meta = self.metadata.get("horizons", {}).get(horizon, {})
        sel_name = bundle.get("model_name")
        sel_comp = h_meta.get("comparisons", {}).get(sel_name, {})
        base_comp = h_meta.get("comparisons", {}).get("PersistenceBaseline", {})

        uncertainty = (
            {
                "confidence_level": 0.90,
                "half_width_mbgl": half_width,
                "lower_mbgl": round(pred_mbgl - half_width, 3),
                "upper_mbgl": round(pred_mbgl + half_width, 3),
            }
            if half_width is not None
            else None
        )

        return {
            "status": "ok",
            "is_ai_prediction": True,
            "predicted_level_mbgl": round(pred_mbgl, 3),
            "predicted_deflection_m": round(pred_mbgl - latest_val, 3),
            "unit": "m bgl",
            "forecast_horizon": horizon,
            "forecast_date": forecast_date,
            "model_name": sel_name,
            "model_version": bundle.get("version"),
            "engine": bundle.get("engine"),
            "uncertainty_interval": uncertainty,
            "model_accuracy": {
                "selected_val_metrics": sel_comp.get("val_metrics"),
                "selected_test_metrics": sel_comp.get("test_metrics"),
                "baseline_test_metrics": base_comp.get("test_metrics"),
                "beats_persistence_baseline_test": bool(h_meta.get("beats_persistence_baseline_test", False)),
                "split_strategy": self.metadata.get("split_strategy"),
                "data_cadence": "Raw 6-hourly telemetry aggregated to daily station medians (median gap: 1.0 day)",
            },
            "station_analytics": {
                "historical_mean_mbgl": round(hist_mean, 3),
                "historical_median_mbgl": round(hist_median, 3),
                "min_mbgl": round(hist_min, 3),
                "max_mbgl": round(hist_max, 3),
                "seasonal_range_m": round(hist_max - hist_min, 3),
                "depth_anomaly_m": round(depth_anomaly, 3),
                "pre_monsoon_mean_mbgl": round(pre_mean, 3) if pre_mean is not None else None,
                "post_monsoon_mean_mbgl": round(post_mean, 3) if post_mean is not None else None,
                "monsoon_recovery_m": monsoon_recovery,
                "annual_depletion_slope_m_per_yr": slope_m_per_yr,
                "years_to_20m_warning": years_to_20m,
                "years_to_30m_warning": years_to_30m,
                "observation_span_days": round(span_days),
                "earliest_observation_date": str(times.iloc[0].date()),
                "days_since_last_obs": days_since_last_obs,
                "anomaly_count": anomaly_count,
                "anomaly_pct": round((anomaly_count / max(1, len(sgrp))) * 100.0, 1),
                "coordinate_warning": coord_warning,
            },
            "station": {
                **station,
                "distance_km": distance_km,
            },
            "recent_actual_history": history_series,
            "data_source_note": (
                "Historical readings are actual monitoring-station measurements; "
                "predicted_level_mbgl is an AI estimate."
            ),
        }
