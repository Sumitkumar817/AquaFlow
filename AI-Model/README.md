# AquaFlow — Delhi-NCR Groundwater AI/ML Module

A modular Python analytics, forecasting, and FastAPI microservice for **real** Delhi-NCR groundwater datasets. It **never** fabricates groundwater readings or random forecasts: when no dataset/model is trained, endpoints honestly return `model_not_trained` or `unavailable`.

## Folder Structure

```text
AI-Model/
  datasets/                      # Place real CSV/XLSX files here (e.g., CGWB / India-WRIS)
    processed/                   # Auto-generated cleaned CSVs & horizon datasets
    weather_cache/               # Cached Open-Meteo archive JSON responses
  outputs/
    charts/                      # Matplotlib/Seaborn PNG exports
    reports/                     # JSON & Markdown EDA, district, correlation & model reports
  notebooks/                     # Space for exploratory Jupyter notebooks
  preprocessing/
    clean_data.py                # Schema mapping, dedup, Delhi-NCR filter, unit check, anomaly flags
    weather_enrich.py            # Open-Meteo historical archive (causal 30/60/90d rain, temp, humidity)
    feature_engineering.py       # Station-scoped lag/trend features & horizon eligibility detection
  analysis/
    groundwater_eda.py           # District, station, monthly, seasonal & yearly charts
    district_analysis.py         # District stats, depletion slope & scarcity screening
    correlation_analysis.py      # Pearson/Spearman weather vs m bgl correlation heatmap
  models/
    train.py                     # Chronological 70/15/15 split; RF, GB, XGBoost vs Persistence Baseline
    evaluate.py                  # MAE, RMSE, R² reports & actual-vs-predicted plots
    predict.py                   # Nearest-station Haversine lookup, inference & 90% residual interval
    artifacts/                   # Saved .joblib models & model_metadata.json
  app.py                         # FastAPI service (:8000)
  run_pipeline.py                # One-command pipeline runner
  requirements.txt
```

## Expected Input Dataset Format (`.csv`, `.xlsx`, `.xls`)

Place files directly inside `AI-Model/datasets/`. Column names are auto-mapped from standard CGWB / India-WRIS headers:

- `Station Name` / `Station Code`
- `Agency`
- `State` & `District` (Tehsil / Block / Village / River Basin optional)
- `Latitude` & `Longitude`
- `RLMSL` (kept separate — **never** mixed with `m bgl`)
- `Data Acquisition Time` (ISO `YYYY-MM-DD` or Indian `DD-MM-YYYY`)
- `Groundwater Level` (depth in **m bgl** — higher means deeper / declined water table; `cm`, `mm`, and `ft` are converted when labelled in the header or `unit` column)

## Setup & Running Locally

### 1. Activate Virtual Environment & Install Packages
```powershell
cd AI-Model
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Run the Analytics & Training Pipeline (after dropping real datasets into `datasets/`)
```powershell
python run_pipeline.py
# Optional flags:
#   --skip-weather    Skip Open-Meteo historical archive API calls
#   --all-districts   Include non-NCR districts in the dataset
```

### 3. Start the FastAPI Microservice
```powershell
.\.venv\Scripts\uvicorn.exe app:app --host 0.0.0.0 --port 8000 --reload
```

### 4. Optionally Sync Cleaned Stations & Observations into MongoDB
From the repository root:
```powershell
node Backend/scripts/syncGroundwaterToMongo.js
```

## API Endpoints (`http://localhost:8000`)

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/health` | Service status, loaded horizons & station count |
| `POST` | `/predict` | Nearest-station forecast (`m bgl`) with 90% uncertainty interval |
| `GET` | `/model/metrics` | Chronological val/test MAE, RMSE, R² vs persistence baseline |
| `GET` | `/analysis/districts` | District aggregations, station counts & depletion trends |
| `GET` | `/analysis/trends` | Monthly, seasonal & yearly EDA summary |
| `GET` | `/analysis/correlations` | Pearson & Spearman weather-to-groundwater correlations |
| `GET` | `/analysis/data-quality` | Cleaning audit (missing, duplicates, anomaly flags, gaps) |
| `GET` | `/stations` | Loaded monitoring stations with latest actual readings |
| `POST` | `/reload` | Hot-reload saved model artifacts after retraining |

## Modelling Decisions & Limitations

1. **No Fabrication**: If `datasets/` is empty or no model artifact exists, endpoints return explicit `model_not_trained` / `unavailable` status with `predicted_level_mbgl: null`.
2. **Anomaly Preservation**: Extreme readings are **flagged** (`is_anomaly=True`, `anomaly_reason`) via physical bounds (`-2` to `150 m bgl`) and station-scoped IQR — never silently deleted.
3. **Chronological Validation**: Splits are strictly chronological (**70% train / 15% val / 15% test**) with `TimeSeriesSplit` hyperparameter tuning to avoid time-series leakage.
4. **Honest Forecast Horizons**: `7d` and `15d` models are only trained when the dataset's median observation gap actually supports dense matching pairs; quarterly/irregular manual CGWB wells will enable `next_observation` (and `30d` only when spacing fits).
5. **LSTM Note**: Deep sequential LSTM models are omitted by default on Python 3.13 without PyTorch/TensorFlow and dense daily DWLR telemetry.
6. **Spatial Limitation**: Locations farther than `MAX_STATION_DISTANCE_KM` (default `25 km`) from any verified station return `no_nearby_station` rather than extrapolating blindly.
7. **District Disclaimer**: District averages summarize available monitoring stations and do not equal the exact groundwater depth at every point inside a district.
