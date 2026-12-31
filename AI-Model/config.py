"""Central configuration for the Delhi-NCR Groundwater AI/ML module."""

from pathlib import Path
import os
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

DATASETS_DIR = BASE_DIR / "datasets"
PROCESSED_DIR = BASE_DIR / "datasets" / "processed"
WEATHER_CACHE_DIR = BASE_DIR / "datasets" / "weather_cache"
OUTPUTS_DIR = BASE_DIR / "outputs"
CHARTS_DIR = OUTPUTS_DIR / "charts"
REPORTS_DIR = OUTPUTS_DIR / "reports"
ARTIFACTS_DIR = BASE_DIR / "models" / "artifacts"

CLEANED_DATA_FILE = PROCESSED_DIR / "groundwater_cleaned.csv"
WEATHER_ENRICHED_FILE = PROCESSED_DIR / "groundwater_weather_enriched.csv"
FEATURES_FILE = PROCESSED_DIR / "groundwater_features.csv"
DATA_QUALITY_REPORT = REPORTS_DIR / "data_quality_report.json"
EDA_SUMMARY_REPORT = REPORTS_DIR / "eda_summary.json"
DISTRICT_REPORT = REPORTS_DIR / "district_analysis.json"
CORRELATION_REPORT = REPORTS_DIR / "correlation_analysis.json"
MODEL_METADATA_FILE = ARTIFACTS_DIR / "model_metadata.json"
EVALUATION_REPORT_JSON = REPORTS_DIR / "model_comparison.json"
EVALUATION_REPORT_MD = REPORTS_DIR / "model_comparison.md"

# Spatial matching guard: predictions are refused if the nearest station
# exceeds this distance (in kilometres) unless a spatial model is validated.
MAX_STATION_DISTANCE_KM = float(os.getenv("MAX_STATION_DISTANCE_KM", "25.0"))

# Strict Delhi-NCR scope (NCT of Delhi + Haryana, UP & Rajasthan NCR sub-regions)
# District names are stored in normalized Title Case aliases mapping to canonical names.
DELHI_NCR_STATES = {
    "delhi",
    "nct of delhi",
    "national capital territory of delhi",
    "haryana",
    "uttar pradesh",
    "rajasthan",
}

DELHI_NCR_DISTRICT_ALIASES = {
    # NCT of Delhi (11 districts + common umbrella label)
    "delhi": "Delhi",
    "new delhi": "New Delhi",
    "central delhi": "Central Delhi",
    "central": "Central Delhi",
    "east delhi": "East Delhi",
    "east": "East Delhi",
    "north delhi": "North Delhi",
    "north": "North Delhi",
    "north east delhi": "North East Delhi",
    "north east": "North East Delhi",
    "northeast delhi": "North East Delhi",
    "north west delhi": "North West Delhi",
    "north west": "North West Delhi",
    "northwest delhi": "North West Delhi",
    "shahdara": "Shahdara",
    "south delhi": "South Delhi",
    "south": "South Delhi",
    "south east delhi": "South East Delhi",
    "south east": "South East Delhi",
    "southeast delhi": "South East Delhi",
    "south west delhi": "South West Delhi",
    "south west": "South West Delhi",
    "southwest delhi": "South West Delhi",
    "west delhi": "West Delhi",
    "west": "West Delhi",
    # Haryana NCR sub-region
    "faridabad": "Faridabad",
    "gurugram": "Gurugram",
    "gurgaon": "Gurugram",
    "jhajjar": "Jhajjar",
    "karnal": "Karnal",
    "mahendragarh": "Mahendragarh",
    "nuh": "Nuh",
    "mewat": "Nuh",
    "palwal": "Palwal",
    "panipat": "Panipat",
    "rewari": "Rewari",
    "rohtak": "Rohtak",
    "sonipat": "Sonipat",
    "sonepat": "Sonipat",
    "bhiwani": "Bhiwani",
    "charkhi dadri": "Charkhi Dadri",
    "jind": "Jind",
    # Uttar Pradesh NCR sub-region
    "baghpat": "Baghpat",
    "bulandshahr": "Bulandshahr",
    "gautam buddh nagar": "Gautam Buddh Nagar",
    "gautambuddhnagar": "Gautam Buddh Nagar",
    "gautam buddha nagar": "Gautam Buddh Nagar",
    "noida": "Gautam Buddh Nagar",
    "ghaziabad": "Ghaziabad",
    "hapur": "Hapur",
    "meerut": "Meerut",
    "muzaffarnagar": "Muzaffarnagar",
    "shamli": "Shamli",
    # Rajasthan NCR sub-region
    "alwar": "Alwar",
    "bharatpur": "Bharatpur",
}

# Restrict strictly to Delhi-NCR districts by default
STRICT_DELHI_NCR = os.getenv("STRICT_DELHI_NCR", "true").lower() == "true"

# Supported prediction horizons (in calendar days).
# "next_observation" is always evaluated; multi-day horizons are ONLY enabled
# when real dataset spacing supports them (see feature_engineering.py).
HORIZON_SPECS = {
    "next_observation": {"days": None, "min_samples": 40},
    "7d": {"days": 7, "min_samples": 120, "max_median_gap_days": 3.0, "tolerance_days": 2},
    "15d": {"days": 15, "min_samples": 120, "max_median_gap_days": 7.0, "tolerance_days": 3},
    "30d": {"days": 30, "min_samples": 100, "max_median_gap_days": 35.0, "tolerance_days": 7},
}

# Physical plausibility bounds for Delhi-NCR groundwater depth (m bgl) used
# strictly for FLAGGING (never silently deleting) potential data errors.
GROUNDWATER_PLAUSIBLE_MIN_MBGL = -2.0  # slight artesian head possible
GROUNDWATER_PLAUSIBLE_MAX_MBGL = 150.0

MODEL_VERSION = "1.0.0"

# Ensure directory scaffold exists when imported
for _dir in (
    DATASETS_DIR,
    PROCESSED_DIR,
    WEATHER_CACHE_DIR,
    CHARTS_DIR,
    REPORTS_DIR,
    ARTIFACTS_DIR,
    BASE_DIR / "notebooks",
):
    _dir.mkdir(parents=True, exist_ok=True)
