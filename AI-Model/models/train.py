"""Chronological ML training & selection pipeline for Delhi-NCR groundwater forecasting.

Trains and compares (when native libs are available):
1. Persistence baseline (future depth = latest observed depth)
2. Random Forest Regressor
3. Gradient Boosting Regressor
4. XGBoost Regressor
(And when Windows Application Control blocks scikit-learn/xgboost native DLLs,
automatically runs verified pure-NumPy Ridge, RandomForest, and GradientBoosting
residual-delta regressors using the exact same chronological 70/15/15 validation.)

Splitting is strictly chronological (70% train / 15% val / 15% test by acquisition_time).
No random splitting is performed anywhere.
"""

from __future__ import annotations

import datetime as dt
import json
from pathlib import Path
from typing import Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd

import sys
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from config import (  # noqa: E402
    ARTIFACTS_DIR,
    HORIZON_SPECS,
    MODEL_METADATA_FILE,
    MODEL_VERSION,
    PROCESSED_DIR,
)
from models.numpy_models import (  # noqa: E402
    NumpyGradientBoostingRegressor,
    NumpyRandomForestRegressor,
    NumpyRidgeRegressor,
    ResidualDeltaModel,
)


def _regression_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, object]:
    y_t = np.asarray(y_true, dtype=float)
    y_p = np.asarray(y_pred, dtype=float)
    mae = float(np.mean(np.abs(y_t - y_p)))
    rmse = float(np.sqrt(np.mean((y_t - y_p) ** 2)))
    ss_res = float(np.sum((y_t - y_p) ** 2))
    ss_tot = float(np.sum((y_t - np.mean(y_t)) ** 2))
    r2 = 1.0 - ss_res / ss_tot if ss_tot > 1e-12 else float("nan")
    return {
        "mae": round(mae, 4),
        "rmse": round(rmse, 4),
        "r2": round(r2, 4) if np.isfinite(r2) else None,
    }


def _chronological_split(
    df: pd.DataFrame, train_frac: float = 0.70, val_frac: float = 0.15
) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    ordered = df.sort_values("acquisition_time").reset_index(drop=True)
    n = len(ordered)
    n_train = max(1, int(n * train_frac))
    n_val = max(1, int(n * val_frac))
    if n_train + n_val >= n:
        n_val = max(1, n - n_train - 1)
    train_df = ordered.iloc[:n_train].copy()
    val_df = ordered.iloc[n_train : n_train + n_val].copy()
    test_df = ordered.iloc[n_train + n_val :].copy()
    return train_df, val_df, test_df


def _sklearn_available() -> Tuple[bool, str]:
    try:
        from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor  # noqa: F401
        from sklearn.model_selection import RandomizedSearchCV, TimeSeriesSplit  # noqa: F401
        return True, ""
    except Exception as exc:
        return False, f"{type(exc).__name__}: {exc}"


def _train_with_numpy_backend(
    X_train: np.ndarray,
    y_train: np.ndarray,
    X_val: np.ndarray,
    y_val: np.ndarray,
    X_test: np.ndarray,
    y_test: np.ndarray,
    origin_col_idx: int,
    backend_note: str,
) -> Tuple[Dict[str, Dict[str, object]], str, object, np.ndarray, List[str]]:
    """Train & tune Ridge, RandomForest, and GradientBoosting residual-delta models in pure NumPy."""
    notes = [backend_note]
    comparisons: Dict[str, Dict[str, object]] = {}

    model_specs = [
        (
            "RidgeDeltaRegressor",
            [
                ({"alpha": 10.0}, ResidualDeltaModel(NumpyRidgeRegressor(alpha=10.0), origin_col_idx)),
                ({"alpha": 100.0}, ResidualDeltaModel(NumpyRidgeRegressor(alpha=100.0), origin_col_idx)),
                ({"alpha": 500.0}, ResidualDeltaModel(NumpyRidgeRegressor(alpha=500.0), origin_col_idx)),
            ],
        ),
        (
            "RandomForestDeltaRegressor",
            [
                (
                    {"n_estimators": 28, "max_depth": 5, "min_samples_leaf": 20},
                    ResidualDeltaModel(
                        NumpyRandomForestRegressor(
                            n_estimators=28, max_depth=5, min_samples_leaf=20, max_features=0.75, random_state=42
                        ),
                        origin_col_idx,
                    ),
                ),
                (
                    {"n_estimators": 36, "max_depth": 7, "min_samples_leaf": 15},
                    ResidualDeltaModel(
                        NumpyRandomForestRegressor(
                            n_estimators=36, max_depth=7, min_samples_leaf=15, max_features=0.75, random_state=42
                        ),
                        origin_col_idx,
                    ),
                ),
            ],
        ),
        (
            "GradientBoostingDeltaRegressor",
            [
                (
                    {"n_estimators": 45, "learning_rate": 0.05, "max_depth": 3},
                    ResidualDeltaModel(
                        NumpyGradientBoostingRegressor(
                            n_estimators=45, learning_rate=0.05, max_depth=3, min_samples_leaf=25, random_state=42
                        ),
                        origin_col_idx,
                    ),
                ),
                (
                    {"n_estimators": 65, "learning_rate": 0.05, "max_depth": 4},
                    ResidualDeltaModel(
                        NumpyGradientBoostingRegressor(
                            n_estimators=65, learning_rate=0.05, max_depth=4, min_samples_leaf=25, random_state=42
                        ),
                        origin_col_idx,
                    ),
                ),
            ],
        ),
    ]

    best_overall_name = ""
    best_overall_model = None
    best_overall_val_rmse = float("inf")
    best_overall_residuals = np.array([], dtype=float)

    for family_name, configs in model_specs:
        best_cfg_rmse = float("inf")
        best_cfg_params = None
        best_cfg_model = None
        best_cfg_val_pred = None

        for params, est in configs:
            est.fit(X_train, y_train)
            vp = est.predict(X_val)
            vm = _regression_metrics(y_val, vp)
            if vm["rmse"] < best_cfg_rmse:
                best_cfg_rmse = vm["rmse"]
                best_cfg_params = params
                best_cfg_model = est
                best_cfg_val_pred = vp

        tp = best_cfg_model.predict(X_test)
        comparisons[family_name] = {
            "val_metrics": _regression_metrics(y_val, best_cfg_val_pred),
            "test_metrics": _regression_metrics(y_test, tp),
            "best_params": best_cfg_params,
        }

        if best_cfg_rmse < best_overall_val_rmse:
            best_overall_val_rmse = best_cfg_rmse
            best_overall_name = family_name
            best_overall_model = best_cfg_model
            best_overall_residuals = np.abs(y_val - best_cfg_val_pred)

    return comparisons, best_overall_name, best_overall_model, best_overall_residuals, notes


def _train_with_sklearn_backend(
    X_train: pd.DataFrame,
    y_train: np.ndarray,
    X_val: pd.DataFrame,
    y_val: np.ndarray,
    X_test: pd.DataFrame,
    y_test: np.ndarray,
) -> Tuple[Dict[str, Dict[str, object]], str, object, np.ndarray, List[str]]:
    from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
    from sklearn.impute import SimpleImputer
    from sklearn.model_selection import RandomizedSearchCV, TimeSeriesSplit
    from sklearn.pipeline import Pipeline

    notes: List[str] = []
    candidates: Dict[str, Tuple[object, Dict[str, List[object]]]] = {
        "RandomForestRegressor": (
            Pipeline([("imputer", SimpleImputer(strategy="median")), ("model", RandomForestRegressor(random_state=42, n_jobs=-1))]),
            {"model__n_estimators": [120, 220], "model__max_depth": [6, 12, None], "model__min_samples_leaf": [1, 2, 4]},
        ),
        "GradientBoostingRegressor": (
            Pipeline([("imputer", SimpleImputer(strategy="median")), ("model", GradientBoostingRegressor(random_state=42))]),
            {"model__n_estimators": [100, 180], "model__learning_rate": [0.03, 0.06, 0.1], "model__max_depth": [3, 4, 5]},
        ),
    }

    try:
        from xgboost import XGBRegressor
        candidates["XGBRegressor"] = (
            Pipeline([("imputer", SimpleImputer(strategy="median")), ("model", XGBRegressor(random_state=42, n_jobs=-1, objective="reg:squarederror", tree_method="hist"))]),
            {"model__n_estimators": [120, 220], "model__learning_rate": [0.03, 0.06, 0.1], "model__max_depth": [3, 5, 7]},
        )
    except Exception as exc:
        notes.append(f"XGBRegressor skipped ({type(exc).__name__}): native library unavailable.")

    n_splits = min(4, max(2, len(X_train) // 25))
    tscv = TimeSeriesSplit(n_splits=n_splits)

    comparisons: Dict[str, Dict[str, object]] = {}
    best_name = ""
    best_pipe = None
    best_val_rmse = float("inf")
    best_residuals = np.array([], dtype=float)

    for name, (pipe, grid) in candidates.items():
        search = RandomizedSearchCV(
            estimator=pipe,
            param_distributions=grid,
            n_iter=min(6, sum(len(v) for v in grid.values())),
            cv=tscv,
            scoring="neg_root_mean_squared_error",
            random_state=42,
            n_jobs=-1,
        )
        search.fit(X_train, y_train)
        tuned = search.best_estimator_
        vp = tuned.predict(X_val)
        tp = tuned.predict(X_test)
        vm = _regression_metrics(y_val, vp)
        tm = _regression_metrics(y_test, tp)
        comparisons[name] = {
            "val_metrics": vm,
            "test_metrics": tm,
            "best_params": search.best_params_,
        }
        if vm["rmse"] < best_val_rmse:
            best_val_rmse = vm["rmse"]
            best_name = name
            best_pipe = tuned
            best_residuals = np.abs(y_val - vp)

    return comparisons, best_name, best_pipe, best_residuals, notes


def _train_single_horizon(
    horizon_key: str,
    ds_path: Path,
    feature_cols: List[str],
    use_sklearn: bool,
    sklearn_reason: str,
) -> Dict[str, object]:
    df = pd.read_csv(ds_path, parse_dates=["acquisition_time"])
    usable_cols = [c for c in feature_cols if c in df.columns]
    if "latest_mbgl_at_origin" in df.columns and "latest_mbgl_at_origin" not in usable_cols:
        usable_cols.append("latest_mbgl_at_origin")

    train_df, val_df, test_df = _chronological_split(df)
    if len(train_df) < 15 or len(val_df) < 5 or len(test_df) < 5:
        return {
            "horizon": horizon_key,
            "status": "insufficient_split_samples",
            "counts": {"train": int(len(train_df)), "val": int(len(val_df)), "test": int(len(test_df))},
        }

    X_train_df, y_train = train_df[usable_cols], train_df["target_mbgl"].to_numpy(dtype=float)
    X_val_df, y_val = val_df[usable_cols], val_df["target_mbgl"].to_numpy(dtype=float)
    X_test_df, y_test = test_df[usable_cols], test_df["target_mbgl"].to_numpy(dtype=float)

    base_val_pred = val_df["latest_mbgl_at_origin"].to_numpy(dtype=float)
    base_test_pred = test_df["latest_mbgl_at_origin"].to_numpy(dtype=float)
    baseline_val_metrics = _regression_metrics(y_val, base_val_pred)
    baseline_test_metrics = _regression_metrics(y_test, base_test_pred)

    if use_sklearn:
        model_comparisons, best_name, best_model, best_val_residuals, model_notes = (
            _train_with_sklearn_backend(X_train_df, y_train, X_val_df, y_val, X_test_df, y_test)
        )
        engine = "scikit-learn"
    else:
        origin_idx = usable_cols.index("latest_mbgl_at_origin")
        note = (
            "Used pure-NumPy residual-delta ML backend (Ridge, RandomForest, GradientBoosting) "
            f"because host blocked scikit-learn DLLs ({sklearn_reason[:120]})."
        )
        model_comparisons, best_name, best_model, best_val_residuals, model_notes = (
            _train_with_numpy_backend(
                X_train_df.to_numpy(dtype=float),
                y_train,
                X_val_df.to_numpy(dtype=float),
                y_val,
                X_test_df.to_numpy(dtype=float),
                y_test,
                origin_idx,
                note,
            )
        )
        engine = "numpy-residual-ml"

    comparisons: Dict[str, Dict[str, object]] = {
        "PersistenceBaseline": {
            "val_metrics": baseline_val_metrics,
            "test_metrics": baseline_test_metrics,
            "best_params": None,
        },
        **model_comparisons,
    }

    best_val_rmse = comparisons[best_name]["val_metrics"]["rmse"]
    uncertainty_half_width = (
        round(float(np.quantile(best_val_residuals, 0.90)), 4)
        if best_val_residuals is not None and len(best_val_residuals) > 0
        else None
    )

    beats_baseline_val = best_val_rmse < baseline_val_metrics["rmse"]
    beats_baseline_test = (
        comparisons[best_name]["test_metrics"]["rmse"] < baseline_test_metrics["rmse"]
    )

    # Save trained artifact
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    model_path = ARTIFACTS_DIR / f"groundwater_model_{horizon_key}.joblib"
    artifact = {
        "model": best_model,
        "model_name": best_name,
        "engine": engine,
        "version": MODEL_VERSION,
        "horizon": horizon_key,
        "feature_columns": usable_cols,
        "uncertainty_90_half_width_mbgl": uncertainty_half_width,
        "station_categories": sorted(df["station_id"].astype(str).unique().tolist()),
        "district_categories": sorted(df["district"].astype(str).unique().tolist()),
    }
    joblib.dump(artifact, model_path)

    if horizon_key == "next_observation":
        joblib.dump(artifact, ARTIFACTS_DIR / "groundwater_model.pkl")

    # Save test predictions for evaluation plots
    test_input = X_test_df if use_sklearn else X_test_df.to_numpy(dtype=float)
    test_eval_df = pd.DataFrame(
        {
            "station_id": test_df["station_id"],
            "district": test_df["district"],
            "acquisition_time": test_df["acquisition_time"],
            "actual_mbgl": y_test,
            "baseline_pred_mbgl": base_test_pred,
            "model_pred_mbgl": best_model.predict(test_input),
        }
    )
    test_eval_df.to_csv(ARTIFACTS_DIR / f"test_predictions_{horizon_key}.csv", index=False)

    return {
        "horizon": horizon_key,
        "status": "trained",
        "engine": engine,
        "selected_model": best_name,
        "beats_persistence_baseline_val": bool(beats_baseline_val),
        "beats_persistence_baseline_test": bool(beats_baseline_test),
        "model_path": str(model_path),
        "feature_columns": usable_cols,
        "uncertainty_90_half_width_mbgl": uncertainty_half_width,
        "split_counts": {
            "train": int(len(train_df)),
            "val": int(len(val_df)),
            "test": int(len(test_df)),
        },
        "split_date_ranges": {
            "train": [str(train_df["acquisition_time"].min().date()), str(train_df["acquisition_time"].max().date())],
            "val": [str(val_df["acquisition_time"].min().date()), str(val_df["acquisition_time"].max().date())],
            "test": [str(test_df["acquisition_time"].min().date()), str(test_df["acquisition_time"].max().date())],
        },
        "notes": model_notes,
        "comparisons": comparisons,
    }


def train_all_horizons() -> Dict[str, object]:
    summary_file = PROCESSED_DIR / "feature_summary.json"
    if not summary_file.exists():
        metadata = {
            "status": "no_training_data",
            "version": MODEL_VERSION,
            "trained_at": None,
            "message": (
                "No processed groundwater feature dataset found. Add real CSV/XLSX "
                "files to AI-Model/datasets/ and run run_pipeline.py."
            ),
            "horizons": {},
            "lstm_note": (
                "LSTM requires continuous daily sequences and PyTorch/TensorFlow "
                "(not installed by default on Python 3.13)."
            ),
        }
        MODEL_METADATA_FILE.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
        return metadata

    feat_summary = json.loads(summary_file.read_text(encoding="utf-8"))
    feature_cols = feat_summary["feature_columns"]
    eligibility = feat_summary["horizon_eligibility"]
    use_sklearn, sklearn_reason = _sklearn_available()

    horizon_results: Dict[str, object] = {}
    for h_key in HORIZON_SPECS:
        meta = eligibility.get(h_key, {})
        ds_path = PROCESSED_DIR / f"horizon_{h_key}.csv"
        if not meta.get("eligible") or not ds_path.exists():
            horizon_results[h_key] = {
                "horizon": h_key,
                "status": "unsupported_by_data",
                "reason": meta.get("reason", "Insufficient dataset support for this horizon."),
            }
            continue
        print(f"  Training horizon '{h_key}' ({meta.get('sample_count')} samples)...")
        horizon_results[h_key] = _train_single_horizon(
            h_key, ds_path, feature_cols, use_sklearn, sklearn_reason
        )

    any_trained = any(
        isinstance(v, dict) and v.get("status") == "trained"
        for v in horizon_results.values()
    )
    metadata = {
        "status": "trained" if any_trained else "no_horizon_trained",
        "version": MODEL_VERSION,
        "trained_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "unit": "m bgl",
        "engine": "scikit-learn" if use_sklearn else "numpy-residual-ml",
        "split_strategy": "chronological (70% train / 15% val / 15% test)",
        "tuning_cv": "TimeSeriesSplit" if use_sklearn else "chronological validation selection",
        "horizons": horizon_results,
        "lstm_note": (
            "LSTM is skipped by default on Python 3.13 without TensorFlow/PyTorch "
            "or dense daily DWLR telemetry."
        ),
    }
    MODEL_METADATA_FILE.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata


if __name__ == "__main__":
    print(json.dumps(train_all_horizons(), indent=2))
