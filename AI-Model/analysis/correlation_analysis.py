"""Correlation analysis between rainfall, temperature, humidity, and groundwater depth (m bgl)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
import seaborn as sns

import sys
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from config import (  # noqa: E402
    CHARTS_DIR,
    CORRELATION_REPORT,
    FEATURES_FILE,
    WEATHER_ENRICHED_FILE,
)

CANDIDATE_COLS = [
    "groundwater_level_mbgl",
    "rainfall_30d_mm",
    "rainfall_60d_mm",
    "rainfall_90d_mm",
    "temp_mean_30d_c",
    "humidity_mean_30d_pct",
]


def run_correlation_analysis() -> Dict[str, object]:
    source = FEATURES_FILE if FEATURES_FILE.exists() else WEATHER_ENRICHED_FILE
    if not source.exists():
        return {
            "status": "missing_weather_data",
            "message": "Run preprocessing/weather_enrich.py and feature_engineering.py first.",
        }

    df = pd.read_csv(source)
    available = [c for c in CANDIDATE_COLS if c in df.columns and df[c].notna().sum() >= 10]

    if "groundwater_level_mbgl" not in available or len(available) < 2:
        report = {
            "status": "insufficient_weather_features",
            "message": (
                "Not enough overlapping weather and groundwater records to compute "
                "meaningful correlations. Run weather_enrich.py with valid coordinates."
            ),
            "available_columns": available,
        }
        CORRELATION_REPORT.write_text(json.dumps(report, indent=2), encoding="utf-8")
        return report

    sub = df[available].dropna()
    if len(sub) < 10:
        report = {
            "status": "insufficient_overlap",
            "message": f"Only {len(sub)} complete rows overlap across weather and groundwater fields.",
        }
        CORRELATION_REPORT.write_text(json.dumps(report, indent=2), encoding="utf-8")
        return report

    pearson = sub.corr(method="pearson")
    spearman = sub.corr(method="spearman")

    CHARTS_DIR.mkdir(parents=True, exist_ok=True)
    plt.figure(figsize=(8, 6))
    sns.heatmap(pearson, annot=True, fmt=".2f", cmap="RdYlGn_r", vmin=-1, vmax=1)
    plt.title("Pearson Correlation: Weather vs Groundwater Depth (m bgl)")
    plt.tight_layout()
    heatmap_path = CHARTS_DIR / "correlation_heatmap.png"
    plt.savefig(heatmap_path, dpi=150)
    plt.close()

    gw_vs_weather = []
    for col in available:
        if col == "groundwater_level_mbgl":
            continue
        p_val = float(pearson.loc["groundwater_level_mbgl", col])
        s_val = float(spearman.loc["groundwater_level_mbgl", col])
        gw_vs_weather.append(
            {
                "feature": col,
                "pearson_r": round(p_val, 4),
                "spearman_rho": round(s_val, 4),
                "interpretation": (
                    "higher value linked with shallower water table (recharge)"
                    if p_val < -0.1
                    else "higher value linked with deeper water table (depletion)"
                    if p_val > 0.1
                    else "weak linear association"
                ),
            }
        )

    report = {
        "status": "ok",
        "complete_rows_used": int(len(sub)),
        "note": (
            "Negative correlation with rainfall means more rain corresponds to lower m bgl "
            "(shallower, recharged groundwater)."
        ),
        "correlations": gw_vs_weather,
        "heatmap_chart": str(heatmap_path),
    }
    CORRELATION_REPORT.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


if __name__ == "__main__":
    print(json.dumps(run_correlation_analysis(), indent=2))
