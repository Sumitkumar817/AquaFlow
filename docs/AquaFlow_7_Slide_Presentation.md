# Water System — AquaFlow
## 7-Slide Presentation Document

**Team Name:** Team Alex  
**Team Leader:** Sumit Kumar  
**Project Name:** Water System — AquaFlow (AI/ML-Based Groundwater Level Prediction & Water Management System, Delhi-NCR)  
**Repository:** https://github.com/Sumitkumar817/AquaFlow

---

## Slide 1 — Title Slide

### Project Title
**Water System — AquaFlow**  
*AI/ML-Based Groundwater Level Prediction & Water Management System (Delhi-NCR)*

### Tagline
*Track every drop. Spot depletion early. Protect tomorrow's groundwater.*

### Team Details
- **Team Name:** Team Alex
- **Team Leader:** Sumit Kumar
- **Domain:** Smart Water Management, Geospatial Mapping & Applied Machine Learning

### At a Glance
- **173,132** raw 6-hourly Delhi telemetry rows analysed (2022–2025)
- **31** active groundwater monitoring stations across **7** Delhi districts
- **100%** real historical weather enrichment via Open-Meteo Archive (`30/30` grids)
- **4** validated AI forecast horizons (`next_observation`, `7d`, `15d`, `30d`)

### Speaker Notes
"Hello everyone, we are Team Alex, led by Sumit Kumar. Today we are presenting **Water System — AquaFlow**, a full-stack, AI-powered water management and groundwater prediction platform built around real Delhi-NCR monitoring data."

---

## Slide 2 — Problem Statement

### Headline
**Silent Depletion, Scattered Data & Reactive Water Waste Management**

### Core Problems
- **Rapid Groundwater Depletion:** Urban extraction in Delhi-NCR frequently exceeds natural monsoon recharge. In our real Delhi dataset, **North Delhi** shows a critical decline rate of **+0.8422 m/yr** (mean depth **15.88 m bgl**).
- **Lack of Localized, Actionable Visibility:** Citizens and civic bodies rely on fragmented portals or static spreadsheets — with no simple location search showing whether local groundwater is **rising, falling, or critical**.
- **Noisy, Unreliable Sensor Telemetry:** Raw government datasets contain severe errors that mislead naive dashboards. Our audit of `gwl_tel_6_hourly_delhi_sw_gw_dl_2021_2025.csv` (**173,132 rows**) uncovered:
  - **112,496 rows (65%)** were `0.0` offline placeholders
  - **1,319 rows** were `999.0` error codes plus an extreme spike (`-847.345 m`)
  - **1,763 rows** contained pre-calibration positive jumps before a `2023-09-21` sign flip
  - Corrupted longitude typos (e.g., `77120175.0` and `7.057178`)
- **Confusion Between Real Facts & Simulated Values:** Many student/civic tools either show uncleaned readings or fabricate random predictions with no uncertainty range.
- **Slow Leak Reporting & Resolution:** Residents lack a unified platform to pin leaks/wastage, attach evidence, and track status from `Open` → `In progress` → `Resolved`.
- **Low Conservation Awareness:** Without localized severity warnings, clear causes, and practical saving steps, households struggle to take meaningful action.

### Suggested Visual
Embed `AI-Model/outputs/charts/district_comparison.png` and `AI-Model/outputs/charts/yearly_groundwater_changes.png`.

### Speaker Notes
"The core problem isn't just water waste — it's the lack of clean, localized, trustworthy groundwater intelligence connecting citizens, real weather, AI forecasts, and civic action."

---

## Slide 3 — Solution & Key Features

### Headline
**AquaFlow: From Raw Telemetry to Actionable Groundwater Intelligence**

### How AquaFlow Solves the Problem
1. **Automated Data Hygiene:** Cleans raw government CSV telemetry, repairs obvious coordinate typos, flags anomalies *without deleting genuine extremes*, normalizes negative/positive depth conventions, and aggregates 6-hourly readings into crisp **daily station medians** (`14,733` verified rows).
2. **Weather + Hydrology Fusion:** Enriches observations with live and historical **Open-Meteo** weather (temperature, soil moisture, humidity, wind speed, elevation, rainfall, and `ET₀` evapotranspiration).
3. **Explainable Multi-Horizon AI Forecasting:** Predicts future groundwater depth (`m bgl`) for **Next observation, 7-day, 15-day, and 30-day** horizons using strictly chronological splits and empirical **90% confidence intervals**, translating changes into **Increasing / Decreasing / Constant** trends.
4. **Honest Civic Transparency:** Strictly separates **Actual Govt. Measurements** from **AI-Predicted Estimates**, refuses to extrapolate beyond **25 km** from any verified station, and provides tailored alerts and water-saving guidance.

### Positive Features Implemented
- **Severity-Colored Interactive Map (`Leaflet + OpenStreetMap`):** Search any region (e.g., *Najafgarh*, *Burari*, *Alipur*) to highlight its real administrative **GeoJSON boundary** colored by actual groundwater level:
  - **Dark Red (`#9b111e`):** Very Low / Critical (`≥ 18 m bgl` or rapid decline `≥ 0.5 m/yr`)
  - **Orange-Red (`#c2410c`):** Low / Declining (`12–18 m bgl` or `≥ 0.15 m/yr`)
  - **Amber (`#b45309`):** Moderate (`7–12 m bgl`)
  - **Green (`#1b7a43`):** Normal / Healthy (`< 7 m bgl`)
  - Includes all **31 clickable monitoring station markers**.
- **One-Click "Predict Upcoming Level" Button:** Instant trend banner indicating **Water Table Falling (Decreasing)**, **Rising (Increasing)**, or **Constant (Stable)**.
- **Deflection & Hydrology View:** Real CSV-driven **Depth Anomaly vs Mean**, **Monsoon Recharge Recovery** (`Apr–May` vs `Oct–Nov`), **Water Table Elevation (ASL)**, **7-Day Net Recharge (`Rain − ET₀`)**, **Annual Depletion Slope**, linear warning threshold projection, and **CPHEEO 135 LPCD** household benchmark.
- **Dedicated Alerts & Solutions Page:** Open-source Leaflet alert map with search bar, real water-level output graph, dynamic **Reasons**, **How to Tackle & Save Water** suggestions, and water-saving quotes.
- **Real Data Graphs Only:** Static/mock consumption and waste charts were removed — graphs display real CSV/API records and automatically hide when data is unavailable.
- **Secure Auth & Civic Console:** JWT `HttpOnly` cookie sessions, bcrypt password hashing, all **28 Indian States & 8 Union Territories** signup selector, login-guarded tabs, Complaints workflow, and Admin console.

### Suggested Visual
Embed a screenshot of the Dashboard map highlighting **Najafgarh** + `AI-Model/outputs/charts/station_trends.png`.

---

## Slide 4 — Technical Architecture, Data Flow & AI Model

### System Architecture Diagram

```text
[ Offline ML Pipeline — AI-Model/ ]
  Raw 6-Hourly Telemetry CSV (173,132 rows)
        │
        ▼
  clean_data.py ──► Audit, repair coords, flag 0/999/spikes, normalize sign, daily median
        │           (14,733 daily rows · 31 active stations · 7 Delhi districts)
        ▼
  weather_enrich.py ──► Open-Meteo Historical Archive (30/30 grids · 100% coverage)
        │               (Causal 30/60/90d rainfall, mean temp, mean humidity)
        ▼
  feature_engineering.py + EDA / District / Correlation Reports (9 PNG charts)
        │               (24 strictly causal station-scoped features)
        ▼
  train.py & evaluate.py ──► Chronological Split (70% Train / 15% Val / 15% Test)
        │                    (Saved .joblib artifacts + model_metadata.json + 90% CI)
        ▼
[ Live Runtime Flow ]
  React + Vite (:5173) ◄── Vite Proxy ──► Express 5 + Node.js (:5000)
     │                                       ├── /api/auth/* (JWT HttpOnly + bcrypt)
     │  Leaflet + OSM + GeoJSON Map          ├── /api/geocode (OSM Nominatim + Polygon)
     │  Live Weather & ET₀ Cards             ├── /api/weather (Open-Meteo Forecast)
     │  Dashboard / Alerts / Forecast        ├── /api/complaints & /api/alerts
     │                                       ├── Axios ──► Python FastAPI (:8000)
     │                                       │              └─ /predict, /stations,
     │                                       │                 /model/metrics, /analysis/*
     └───────────────────────────────────────└── Mongoose ──► MongoDB Atlas (aquaflow)
```

### AI Model Methodology
- **Prediction Target:** Groundwater depth in **`m bgl`** (higher `m bgl` = deeper water table).
- **24 Causal Features (zero future leakage):** Latitude, longitude, RLMSL, station/district IDs, cyclical month (`sin/cos`), season, station-scoped lags (`lag_1/2/3`), delta, rolling mean/std, days since prior observation, expanding historical slope (`m/yr`), and Open-Meteo causal weather (`rainfall_30d/60d/90d_mm`, `temp_mean_30d_c`, `humidity_mean_30d_pct`).
- **Residual-Delta Learning:** Predicts change ($\Delta y = y_{t+h} - y_t$) added back to the latest observed depth — directly competing against a **Persistence Baseline**.
- **Algorithms Compared:** `PersistenceBaseline`, `RidgeDeltaRegressor`, `RandomForestDeltaRegressor`, `GradientBoostingDeltaRegressor` *(pure-NumPy engine used when host OS blocks `scikit-learn`/`xgboost` native DLLs; `sklearn`/`xgboost` enable automatically on Linux/Docker)*.
- **Data Frequency:** Raw **6-hourly telemetry** (`0.25d` median gap) aggregated to **daily station medians** (`1.0d` median gap) — supporting legitimate `7d`, `15d`, and `30d` horizons (plus exported monthly & yearly summaries).

### Verified Model Evaluation (Unseen Future Test Split)

| Horizon | Selected Model | Test MAE | Test RMSE | Test R² | 90% Error Band | Beats Baseline (Test)? |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `next_observation` | `RidgeDeltaRegressor` | `0.0414 m` | `0.1360 m` | `0.9995` | `±0.09 m` | Close tie (`0.1336 m`) |
| `7d` | `RidgeDeltaRegressor` | `0.1542 m` | `0.3869 m` | `0.9960` | `±0.25 m` | `GBR`: `0.3795 m` |
| `15d` | `RidgeDeltaRegressor` | `0.2658 m` | `0.6798 m` | `0.9879` | `±0.43 m` | `GBR`: `0.6384 m` |
| **`30d`** | **`RandomForestDeltaRegressor`** | **`0.3578 m`** | **`0.9503 m`** | **`0.9763`** | **`±0.78 m`** | **Yes (`0.9645 m`)** |

### Live Request Flow
`Location Search` → `OSM Nominatim Geocode + GeoJSON Boundary` → `Haversine Nearest-Station Match (≤ 25 km)` → `Causal Feature Vector` → `Model Prediction + 90% CI` → `Save to MongoDB` → `Render Actual vs. AI Estimate & Severity-Colored Border`.

### Suggested Visual
Embed `AI-Model/outputs/charts/actual_vs_predicted_30d.png` and `AI-Model/outputs/charts/correlation_heatmap.png`.

---

## Slide 5 — Complete Technology Stack & Purpose

| Layer | Technology | Purpose in AquaFlow |
| :--- | :--- | :--- |
| **Frontend Framework** | **React 19** + **Vite 6** | Fast modular SPA (`Home`, `Dashboard`, `Alerts`, `Forecast`, `Complaints`, `Admin`, `Login`), dev `/api` proxy, production bundling |
| **Interactive Mapping** | **Leaflet 1.9.4** + **OpenStreetMap** | Live map tiles, severity-colored GeoJSON region borders, custom pins, and 31 clickable monitoring stations |
| **Icons & Styling** | **@iconify/react** (`fa6-solid` subset) + **Custom CSS** | Offline crisp SVG icons (no external CDN dependency), `@container` responsive tables, mint/forest/pink design tokens |
| **Backend Runtime** | **Node.js** + **Express 5** | REST API gateway for authentication, geocoding/weather proxies, alerts, complaints, and ML orchestration |
| **Service Communication** | **Axios** | Connects Express (`:5000`) to Python FastAPI (`:8000`) with timeouts and graceful offline handling |
| **Security & Auth** | **jsonwebtoken**, **bcryptjs**, **cookie-parser**, **cors**, **dotenv** | Salted password hashing, `HttpOnly` `SameSite=Lax` JWT session cookies, login-guarded navigation |
| **Database** | **MongoDB Atlas** + **Mongoose 9** | Stores `users`, `alerts`, `complaints`, `readings`, `groundwaterstations` (31), `groundwaterobservations` (14,733), `groundwaterpredictions`, `modelmetrics`, and `weatherrecords` |
| **AI/ML Microservice** | **Python 3.13**, **FastAPI**, **Uvicorn**, **Pydantic** | Exposes `/health`, `/predict`, `/model/metrics`, `/analysis/*`, `/stations`, and hot `/reload` |
| **Data & ML Libraries** | **Pandas**, **NumPy**, **SciPy**, **Joblib**, **Matplotlib**, **Seaborn** *(+ `scikit-learn` / `xgboost` on Linux/Docker)* | Cleaning, weather enrichment, feature engineering, chronological training, residual-delta regression, `.joblib` serialization, and 9 PNG reports |
| **External Open APIs** | **OpenStreetMap Nominatim** & **Open-Meteo** (Forecast + Archive) | Free geocoding with polygon boundaries + live weather, soil moisture, elevation, `ET₀`, and historical rainfall (zero API key required) |

---

## Slide 6 — Future Scope & Enhancements

### 1. AI, Hydrogeology & Data Upgrades
- **Containerized XGBoost / LightGBM / LSTM:** Deploy FastAPI in **Docker (Linux)** to remove Windows DLL blocks and enable deep sequential **LSTM / Temporal Fusion** models on dense multi-year DWLR telemetry.
- **Live Weather Fed Directly Into `/predict`:** Pipe real-time rolling 30/60/90-day rainfall and temperature from Open-Meteo directly into every live forecast request.
- **Validated Spatial Interpolation (Kriging / IDW):** Estimate groundwater depth for locations `> 25 km` from active stations using leave-one-station-out cross-validation instead of returning `no_nearby_station`.
- **Aquifer & Extraction Integration:** Add Delhi aquifer types (alluvium vs. South Delhi quartzite ridge), **CGWB Stage of Groundwater Extraction (`SoE %`)**, and **Specific Yield (`Sy`)** to estimate actual water volume lost in million litres.
- **ML Leak & Usage Anomaly Detection:** Replace threshold checks with **Isolation Forest** anomaly detection per zone/station.
- **Automated Retraining Pipeline:** Schedule ingestion of newly published India-WRIS/CGWB telemetry, compare challenger models against production RMSE, and trigger `/reload` automatically when better.

### 2. Platform, Backend & Security Features
- **Real Cloud Photo Uploads:** Connect the Complaints page photo picker to **Cloudinary / AWS S3 + Multer** for real leak/burst-pipe photo evidence.
- **Strict Role-Based Access Control (RBAC):** Add `requireRole('admin')` middleware and admin seed scripts for multi-zone civic operations.
- **BIS `IS 10500` Water Quality Module:** Track pH, TDS, Nitrate (`NO₃`), and Fluoride (`F⁻`) alongside groundwater depth.
- **Caching & Rate Limiting:** Persist Open-Meteo readings in `WeatherRecord` with TTL caching and add request rate-limiting on public APIs.

### 3. User Experience & Cloud Deployment
- **Interactive Charts & Exports:** Upgrade CSS bars to zoomable **Recharts** dual-line charts with shaded 90% confidence bands, plus downloadable **PDF/CSV** district depletion reports.
- **Proactive Multi-Channel Alerts:** SMS, Email, WhatsApp, and Web Push alerts when a user's area crosses into **Low / Critical** status.
- **Mobile PWA & Multilingual UI:** Offline-ready Progressive Web App with **Hindi & English** support for broader Delhi-NCR citizen reach.
- **Production Cloud Hosting:** React on **Vercel/Netlify**, Express on **Render/Railway**, FastAPI in **Docker**, and MongoDB on **Atlas**.

---

## Slide 7 — Project Links & Thank You

### Project Links
- **GitHub Repository:** https://github.com/Sumitkumar817/AquaFlow
- **Demo Video URL:** `[Insert your YouTube / Google Drive demo video link here]`
- **Live Deployed App:** `[Insert your deployed frontend/backend URL here]`
- **FastAPI Swagger Docs (local):** `http://localhost:8000/docs`

### Data Sources & Open APIs
- Delhi SW GW 6-Hourly Groundwater Telemetry CSV (2021–2025)
- Open-Meteo Forecast & Historical Archive API — https://open-meteo.com
- OpenStreetMap & Nominatim Geocoding — https://www.openstreetmap.org

### Team
- **Project:** **Water System — AquaFlow**
- **Team Name:** **Team Alex**
- **Team Leader:** **Sumit Kumar**

### Closing
> **Thank You!**  
> *Every drop tracked is a drop saved.*  
> **We welcome your questions and feedback.**
