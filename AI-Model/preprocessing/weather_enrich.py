"""Enrich cleaned groundwater observations with real historical weather data from Open-Meteo Archive.

Computes strictly causal (past-only) rolling weather features:
- rainfall_30d_mm, rainfall_60d_mm, rainfall_90d_mm
- temp_mean_30d_c
- humidity_mean_30d_pct

Responses are cached per rounded station coordinate (~1 km grid) in AI-Model/datasets/weather_cache/.
Missing coordinates or failed requests leave NaN (never fabricated weather data).
"""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Dict, Optional

import numpy as np
import pandas as pd
import requests

import sys
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from config import (  # noqa: E402
    CLEANED_DATA_FILE,
    WEATHER_CACHE_DIR,
    WEATHER_ENRICHED_FILE,
)

ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"


def _cache_path(lat_r: float, lon_r: float, start_date: str, end_date: str) -> Path:
    WEATHER_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    return WEATHER_CACHE_DIR / f"meteo_{lat_r}_{lon_r}_{start_date}_{end_date}.json"


def fetch_station_archive(
    lat: float,
    lon: float,
    start_date: str,
    end_date: str,
    timeout: int = 25,
) -> Optional[pd.DataFrame]:
    """Fetch daily historical weather for a coordinate window, using on-disk JSON cache."""
    lat_r, lon_r = round(float(lat), 2), round(float(lon), 2)
    cache_file = _cache_path(lat_r, lon_r, start_date, end_date)

    if cache_file.exists():
        payload = json.loads(cache_file.read_text(encoding="utf-8"))
    else:
        params = {
            "latitude": lat_r,
            "longitude": lon_r,
            "start_date": start_date,
            "end_date": end_date,
            "daily": "precipitation_sum,temperature_2m_mean,relative_humidity_2m_mean",
            "timezone": "Asia/Kolkata",
        }
        try:
            resp = requests.get(ARCHIVE_URL, params=params, timeout=timeout)
            resp.raise_for_status()
            payload = resp.json()
            cache_file.write_text(json.dumps(payload), encoding="utf-8")
            time.sleep(0.25)  # Be polite to Open-Meteo archive API
        except requests.RequestException:
            return None

    daily = payload.get("daily")
    if not daily or not daily.get("time"):
        return None

    wdf = pd.DataFrame(
        {
            "date": pd.to_datetime(daily["time"]),
            "precip_mm": pd.to_numeric(daily.get("precipitation_sum"), errors="coerce"),
            "temp_c": pd.to_numeric(daily.get("temperature_2m_mean"), errors="coerce"),
            "humidity_pct": pd.to_numeric(
                daily.get("relative_humidity_2m_mean"), errors="coerce"
            ),
        }
    ).sort_values("date")

    # Strictly causal past-only rolling windows
    wdf["rainfall_30d_mm"] = wdf["precip_mm"].rolling(30, min_periods=15).sum()
    wdf["rainfall_60d_mm"] = wdf["precip_mm"].rolling(60, min_periods=30).sum()
    wdf["rainfall_90d_mm"] = wdf["precip_mm"].rolling(90, min_periods=45).sum()
    wdf["temp_mean_30d_c"] = wdf["temp_c"].rolling(30, min_periods=15).mean()
    wdf["humidity_mean_30d_pct"] = wdf["humidity_pct"].rolling(30, min_periods=15).mean()
    return wdf


def enrich_with_weather(cleaned_path: Path = CLEANED_DATA_FILE) -> Dict[str, object]:
    """Attach historical Open-Meteo weather features to cleaned observations."""
    if not cleaned_path.exists():
        return {
            "status": "missing_cleaned_data",
            "message": f"Run preprocessing/clean_data.py first ({cleaned_path} not found).",
        }

    df = pd.read_csv(cleaned_path, parse_dates=["acquisition_time"])
    weather_cols = [
        "rainfall_30d_mm",
        "rainfall_60d_mm",
        "rainfall_90d_mm",
        "temp_mean_30d_c",
        "humidity_mean_30d_pct",
    ]
    for col in weather_cols:
        df[col] = np.nan

    coord_df = df.dropna(subset=["latitude", "longitude", "acquisition_time"]).copy()
    if coord_df.empty:
        df.to_csv(WEATHER_ENRICHED_FILE, index=False)
        return {
            "status": "no_coordinates",
            "message": "No rows have valid latitude/longitude; weather columns left empty.",
            "output_file": str(WEATHER_ENRICHED_FILE),
        }

    coord_df["lat_r"] = coord_df["latitude"].round(2)
    coord_df["lon_r"] = coord_df["longitude"].round(2)
    today = pd.Timestamp.utcnow().normalize().tz_localize(None) - pd.Timedelta(days=2)

    grids_fetched = 0
    grids_failed = 0

    for (lat_r, lon_r), grp in coord_df.groupby(["lat_r", "lon_r"]):
        start_dt = (grp["acquisition_time"].min() - pd.Timedelta(days=90)).date()
        end_dt = min(grp["acquisition_time"].max(), today).date()
        if end_dt <= start_dt:
            continue

        wdf = fetch_station_archive(lat_r, lon_r, str(start_dt), str(end_dt))
        if wdf is None:
            grids_failed += 1
            continue

        grids_fetched += 1
        lookup = wdf.set_index("date")[weather_cols]
        obs_dates = grp["acquisition_time"].dt.normalize()
        matched = lookup.reindex(obs_dates)
        matched.index = grp.index
        for col in weather_cols:
            df.loc[grp.index, col] = matched[col]

    df.to_csv(WEATHER_ENRICHED_FILE, index=False)
    coverage = {
        col: round(float(df[col].notna().mean() * 100.0), 1) for col in weather_cols
    }
    return {
        "status": "ok",
        "grids_fetched": grids_fetched,
        "grids_failed": grids_failed,
        "weather_coverage_pct": coverage,
        "output_file": str(WEATHER_ENRICHED_FILE),
    }


if __name__ == "__main__":
    print(json.dumps(enrich_with_weather(), indent=2))
