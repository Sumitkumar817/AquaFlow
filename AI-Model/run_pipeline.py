"""End-to-end orchestrator for cleaning, weather enrichment, EDA, training, and evaluation.

Usage:
  python run_pipeline.py
  python run_pipeline.py --skip-weather
"""

from __future__ import annotations

import argparse
import json

from analysis.correlation_analysis import run_correlation_analysis
from analysis.district_analysis import run_district_analysis
from analysis.groundwater_eda import run_eda
from models.evaluate import run_evaluation
from models.train import train_all_horizons
from preprocessing.clean_data import clean_datasets
from preprocessing.feature_engineering import run_feature_engineering
from preprocessing.weather_enrich import enrich_with_weather


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Run the AquaFlow Delhi-NCR groundwater analytics & ML pipeline."
    )
    parser.add_argument(
        "--skip-weather",
        action="store_true",
        help="Skip fetching historical rainfall/temperature/humidity from Open-Meteo Archive.",
    )
    parser.add_argument(
        "--all-districts",
        action="store_true",
        help="Include all districts in the dataset instead of filtering strictly to Delhi-NCR.",
    )
    args = parser.parse_args()

    print("\n[1/7] Cleaning & auditing datasets...")
    clean_report = clean_datasets(strict_delhi_ncr=not args.all_districts)
    print(json.dumps(clean_report, indent=2))
    if clean_report.get("status") != "ok":
        print("\nPipeline stopped cleanly: add real groundwater CSV/XLSX files to AI-Model/datasets/ first.")
        return

    if not args.skip_weather:
        print("\n[2/7] Enriching observations with Open-Meteo historical weather...")
        print(json.dumps(enrich_with_weather(), indent=2))
    else:
        print("\n[2/7] Skipping Open-Meteo historical weather enrichment.")

    print("\n[3/7] Running station-scoped feature engineering & horizon eligibility checks...")
    print(json.dumps(run_feature_engineering(), indent=2))

    print("\n[4/7] Running exploratory data analysis (EDA)...")
    print(json.dumps(run_eda(), indent=2))

    print("\n[5/7] Running district-wise groundwater & depletion analysis...")
    print(json.dumps(run_district_analysis(), indent=2))

    print("\n[6/7] Running weather vs groundwater correlation analysis...")
    print(json.dumps(run_correlation_analysis(), indent=2))

    print("\n[7/7] Training & evaluating ML models (chronological split)...")
    print(json.dumps(train_all_horizons(), indent=2))
    print(json.dumps(run_evaluation(), indent=2))


if __name__ == "__main__":
    main()
