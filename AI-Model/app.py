"""FastAPI microservice exposing Delhi-NCR groundwater analytics and ML predictions."""

from __future__ import annotations

import json
from typing import Dict, Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from config import (
    CORRELATION_REPORT,
    DATA_QUALITY_REPORT,
    DISTRICT_REPORT,
    EDA_SUMMARY_REPORT,
    EVALUATION_REPORT_JSON,
    HORIZON_SPECS,
    MODEL_METADATA_FILE,
    MODEL_VERSION,
)
from models.predict import GroundwaterPredictor

app = FastAPI(
    title="AquaFlow Groundwater AI/ML Service",
    version=MODEL_VERSION,
    description=(
        "Analyses real Delhi-NCR groundwater datasets and produces validated "
        "predictions (m bgl) without fabricating missing observations."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

predictor = GroundwaterPredictor()


class PredictRequest(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    station_id: Optional[str] = None
    forecast_horizon: str = Field(default="next_observation")
    weather_features: Optional[Dict[str, Optional[float]]] = None


def _read_json_or_empty(path, missing_msg: str) -> Dict[str, object]:
    if not path.exists():
        return {"status": "unavailable", "message": missing_msg}
    return json.loads(path.read_text(encoding="utf-8"))


@app.get("/health")
def health() -> Dict[str, object]:
    return {
        "status": "ok",
        "service": "aquaflow-ai-model",
        "version": MODEL_VERSION,
        "models_loaded": sorted(predictor.models.keys()),
        "stations_loaded": len(predictor.stations),
        "supported_horizons": list(HORIZON_SPECS.keys()),
    }


@app.post("/predict")
def predict_groundwater(payload: PredictRequest) -> Dict[str, object]:
    return predictor.predict(
        latitude=payload.latitude,
        longitude=payload.longitude,
        horizon=payload.forecast_horizon,
        station_id=payload.station_id,
        weather_overrides=payload.weather_features,
    )


@app.get("/model/metrics")
def model_metrics() -> Dict[str, object]:
    if EVALUATION_REPORT_JSON.exists():
        return json.loads(EVALUATION_REPORT_JSON.read_text(encoding="utf-8"))
    return _read_json_or_empty(
        MODEL_METADATA_FILE,
        "No trained model metrics found yet. Add real datasets to AI-Model/datasets/ and run run_pipeline.py.",
    )


@app.get("/analysis/districts")
def district_analysis() -> Dict[str, object]:
    return _read_json_or_empty(
        DISTRICT_REPORT,
        "District analysis not generated yet. Add real datasets to AI-Model/datasets/ and run run_pipeline.py.",
    )


@app.get("/analysis/trends")
def trend_analysis() -> Dict[str, object]:
    return _read_json_or_empty(
        EDA_SUMMARY_REPORT,
        "Trend analysis not generated yet. Add real datasets to AI-Model/datasets/ and run run_pipeline.py.",
    )


@app.get("/analysis/correlations")
def correlation_analysis() -> Dict[str, object]:
    return _read_json_or_empty(
        CORRELATION_REPORT,
        "Correlation analysis not generated yet. Run weather enrichment and analysis scripts first.",
    )


@app.get("/analysis/data-quality")
def data_quality() -> Dict[str, object]:
    return _read_json_or_empty(
        DATA_QUALITY_REPORT,
        "Data quality report not generated yet. Run preprocessing/clean_data.py first.",
    )


@app.get("/stations")
def list_stations() -> Dict[str, object]:
    return {
        "status": "ok" if predictor.stations else "unavailable",
        "station_count": len(predictor.stations),
        "stations": predictor.stations,
    }


@app.post("/reload")
def reload_artifacts() -> Dict[str, object]:
    predictor.reload()
    return {
        "status": "ok",
        "models_loaded": sorted(predictor.models.keys()),
        "stations_loaded": len(predictor.stations),
    }
