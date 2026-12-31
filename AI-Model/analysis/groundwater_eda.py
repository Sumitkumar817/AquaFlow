"""Exploratory Data Analysis (EDA) for Delhi-NCR groundwater levels.

Generates Matplotlib/Seaborn charts and a structured JSON summary covering:
- District-wise groundwater depth comparison (m bgl)
- Station-wise historical trends (top stations by record count)
- Monthly & seasonal groundwater patterns (Winter, Pre-Monsoon, Monsoon, Post-Monsoon)
- Yearly groundwater change & depletion analysis
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns

import sys
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from config import CHARTS_DIR, CLEANED_DATA_FILE, EDA_SUMMARY_REPORT  # noqa: E402

SEASON_LABELS = {
    12: "Winter", 1: "Winter", 2: "Winter",
    3: "Pre-Monsoon", 4: "Pre-Monsoon", 5: "Pre-Monsoon",
    6: "Monsoon", 7: "Monsoon", 8: "Monsoon", 9: "Monsoon",
    10: "Post-Monsoon", 11: "Post-Monsoon",
}
SEASON_ORDER = ["Winter", "Pre-Monsoon", "Monsoon", "Post-Monsoon"]


def run_eda(cleaned_path: Path = CLEANED_DATA_FILE) -> Dict[str, object]:
    if not cleaned_path.exists():
        return {
            "status": "missing_cleaned_data",
            "message": "Run preprocessing/clean_data.py first.",
        }

    df = pd.read_csv(cleaned_path, parse_dates=["acquisition_time"])
    valid = df[df["is_valid_observation"].astype(bool)].copy()
    if valid.empty:
        return {"status": "no_valid_observations", "message": "Cleaned dataset has 0 valid rows."}

    CHARTS_DIR.mkdir(parents=True, exist_ok=True)
    sns.set_theme(style="whitegrid")
    valid["month"] = valid["acquisition_time"].dt.month
    valid["year"] = valid["acquisition_time"].dt.year
    valid["season"] = valid["month"].map(SEASON_LABELS)

    charts_created = []

    # 1. District-wise comparison (higher m bgl = deeper / more depleted)
    dist_stats = (
        valid.groupby("district")["groundwater_level_mbgl"]
        .agg(["count", "mean", "median", "min", "max"])
        .sort_values("mean", ascending=False)
    )
    plt.figure(figsize=(11, max(5, 0.38 * len(dist_stats))))
    sns.barplot(
        x=dist_stats["mean"],
        y=dist_stats.index,
        color="#2d6a4f",
    )
    plt.xlabel("Average Groundwater Depth (m bgl — higher means deeper)")
    plt.ylabel("District")
    plt.title("Delhi-NCR District-Wise Mean Groundwater Depth")
    plt.tight_layout()
    p1 = CHARTS_DIR / "district_comparison.png"
    plt.savefig(p1, dpi=150)
    plt.close()
    charts_created.append(str(p1))

    # 2. Top 6 stations historical trends
    top_stations = valid["station_id"].value_counts().head(6).index.tolist()
    plt.figure(figsize=(12, 6))
    for st_id in top_stations:
        sub = valid[valid["station_id"] == st_id].sort_values("acquisition_time")
        label = f"{sub['station_name'].iloc[0]} ({sub['district'].iloc[0]})"
        plt.plot(sub["acquisition_time"], sub["groundwater_level_mbgl"], marker="o", markersize=2.5, label=label)
    plt.gca().invert_yaxis()  # Depth convention: deeper downwards
    plt.ylabel("Groundwater Depth (m bgl, deeper ↓)")
    plt.xlabel("Observation Date")
    plt.title("Historical Groundwater Trends — Top Stations by Observation Count")
    plt.legend(fontsize=8, loc="best")
    plt.tight_layout()
    p2 = CHARTS_DIR / "station_trends.png"
    plt.savefig(p2, dpi=150)
    plt.close()
    charts_created.append(str(p2))

    # 3. Monthly & Seasonal patterns
    monthly = valid.groupby("month")["groundwater_level_mbgl"].agg(["count", "mean", "median"])
    fig, axes = plt.subplots(1, 2, figsize=(13, 5))
    sns.lineplot(x=monthly.index, y=monthly["mean"], marker="o", color="#e75480", ax=axes[0])
    axes[0].set_title("Monthly Mean Groundwater Depth (m bgl)")
    axes[0].set_xlabel("Month")
    axes[0].set_ylabel("Mean Depth (m bgl)")
    axes[0].set_xticks(range(1, 13))

    sns.boxplot(
        data=valid,
        x="season",
        y="groundwater_level_mbgl",
        order=[s for s in SEASON_ORDER if s in valid["season"].unique()],
        color="#40916c",
        ax=axes[1],
    )
    axes[1].set_title("Seasonal Groundwater Depth Distribution")
    axes[1].set_xlabel("Season")
    axes[1].set_ylabel("Depth (m bgl)")
    plt.tight_layout()
    p3 = CHARTS_DIR / "monthly_seasonal_patterns.png"
    plt.savefig(p3, dpi=150)
    plt.close()
    charts_created.append(str(p3))

    # 4. Yearly groundwater changes
    yearly = valid.groupby("year")["groundwater_level_mbgl"].agg(["count", "mean", "median"])
    plt.figure(figsize=(10, 5))
    sns.lineplot(x=yearly.index, y=yearly["mean"], marker="o", color="#1b4332", label="Mean depth (m bgl)")
    plt.xlabel("Year")
    plt.ylabel("Groundwater Depth (m bgl)")
    plt.title("Yearly Groundwater Depth Trend (Delhi-NCR)")
    plt.tight_layout()
    p4 = CHARTS_DIR / "yearly_groundwater_changes.png"
    plt.savefig(p4, dpi=150)
    plt.close()
    charts_created.append(str(p4))

    # Overall linear trend (positive slope = water table declining)
    yearly_slope = None
    if len(yearly) >= 2:
        yearly_slope = round(
            float(np.polyfit(yearly.index.to_numpy(dtype=float), yearly["mean"].to_numpy(dtype=float), 1)[0]),
            4,
        )

    summary = {
        "status": "ok",
        "valid_observations": int(len(valid)),
        "station_count": int(valid["station_id"].nunique()),
        "district_count": int(valid["district"].nunique()),
        "anomaly_count": int(valid["is_anomaly"].sum()),
        "date_range": {
            "start": str(valid["acquisition_time"].min().date()),
            "end": str(valid["acquisition_time"].max().date()),
        },
        "overall_depth_mbgl": {
            "mean": round(float(valid["groundwater_level_mbgl"].mean()), 3),
            "median": round(float(valid["groundwater_level_mbgl"].median()), 3),
            "min": round(float(valid["groundwater_level_mbgl"].min()), 3),
            "max": round(float(valid["groundwater_level_mbgl"].max()), 3),
        },
        "yearly_trend_m_per_year": yearly_slope,
        "monthly_profile": [
            {
                "month": int(m),
                "observations": int(row["count"]),
                "mean_mbgl": round(float(row["mean"]), 3),
                "median_mbgl": round(float(row["median"]), 3),
            }
            for m, row in monthly.iterrows()
        ],
        "yearly_profile": [
            {
                "year": int(y),
                "observations": int(row["count"]),
                "mean_mbgl": round(float(row["mean"]), 3),
                "median_mbgl": round(float(row["median"]), 3),
            }
            for y, row in yearly.iterrows()
        ],
        "charts_generated": charts_created,
    }

    EDA_SUMMARY_REPORT.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    return summary


if __name__ == "__main__":
    print(json.dumps(run_eda(), indent=2))
