"""Generate model evaluation & comparison reports (JSON + Markdown) and residual plots."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

import sys
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from config import (  # noqa: E402
    ARTIFACTS_DIR,
    CHARTS_DIR,
    EVALUATION_REPORT_JSON,
    EVALUATION_REPORT_MD,
    MODEL_METADATA_FILE,
)


def run_evaluation() -> Dict[str, object]:
    if not MODEL_METADATA_FILE.exists():
        return {
            "status": "model_not_trained",
            "message": "Run models/train.py after adding a real groundwater dataset.",
        }

    metadata = json.loads(MODEL_METADATA_FILE.read_text(encoding="utf-8"))
    if metadata.get("status") != "trained":
        return {
            "status": metadata.get("status", "model_not_trained"),
            "message": metadata.get("message", "No trained horizons available to evaluate."),
        }

    CHARTS_DIR.mkdir(parents=True, exist_ok=True)
    md_lines = [
        "# Groundwater Model Evaluation & Comparison Report",
        "",
        f"- **Version**: `{metadata.get('version')}`",
        f"- **Trained at**: `{metadata.get('trained_at')}`",
        f"- **Split strategy**: {metadata.get('split_strategy')}",
        f"- **Unit**: `{metadata.get('unit', 'm bgl')}` (higher = deeper water table)",
        "",
    ]

    charts = []
    for h_key, h_info in metadata.get("horizons", {}).items():
        md_lines.append(f"## Horizon: `{h_key}`")
        if h_info.get("status") != "trained":
            md_lines.append(f"- **Status**: `{h_info.get('status')}` — {h_info.get('reason', '')}")
            md_lines.append("")
            continue

        md_lines.append(f"- **Selected model**: `{h_info['selected_model']}`")
        md_lines.append(
            f"- **90% residual uncertainty half-width**: `±{h_info['uncertainty_90_half_width_mbgl']} m bgl`"
        )
        md_lines.append(
            f"- **Beats persistence baseline (test RMSE)**: `{h_info['beats_persistence_baseline_test']}`"
        )
        md_lines.append("")
        md_lines.append("| Model | Val MAE | Val RMSE | Val R² | Test MAE | Test RMSE | Test R² |")
        md_lines.append("| :--- | :---: | :---: | :---: | :---: | :---: | :---: |")

        for m_name, metrics in h_info.get("comparisons", {}).items():
            vm = metrics["val_metrics"]
            tm = metrics["test_metrics"]
            md_lines.append(
                f"| {m_name} | {vm['mae']} | {vm['rmse']} | {vm['r2']} | "
                f"{tm['mae']} | {tm['rmse']} | {tm['r2']} |"
            )
        md_lines.append("")

        eval_csv = ARTIFACTS_DIR / f"test_predictions_{h_key}.csv"
        if eval_csv.exists():
            edf = pd.read_csv(eval_csv)
            plt.figure(figsize=(8, 5))
            plt.scatter(edf["actual_mbgl"], edf["model_pred_mbgl"], alpha=0.65, color="#1b4332", label="AI prediction")
            lims = [
                min(edf["actual_mbgl"].min(), edf["model_pred_mbgl"].min()),
                max(edf["actual_mbgl"].max(), edf["model_pred_mbgl"].max()),
            ]
            plt.plot(lims, lims, "--", color="#e75480", label="Perfect fit")
            plt.xlabel("Actual Depth (m bgl)")
            plt.ylabel("Predicted Depth (m bgl)")
            plt.title(f"Actual vs Predicted Groundwater Depth ({h_key})")
            plt.legend()
            plt.tight_layout()
            c_path = CHARTS_DIR / f"actual_vs_predicted_{h_key}.png"
            plt.savefig(c_path, dpi=150)
            plt.close()
            charts.append(str(c_path))

    EVALUATION_REPORT_JSON.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    EVALUATION_REPORT_MD.write_text("\n".join(md_lines) + "\n", encoding="utf-8")

    return {
        "status": "ok",
        "json_report": str(EVALUATION_REPORT_JSON),
        "markdown_report": str(EVALUATION_REPORT_MD),
        "charts": charts,
    }


if __name__ == "__main__":
    print(json.dumps(run_evaluation(), indent=2))
