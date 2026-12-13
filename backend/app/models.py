"""ML model training, held-out evaluation, and SHAP explainability."""

from __future__ import annotations

from typing import Any

import numpy as np
import shap
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split

from app.data import machines, make_training_data

FEATURE_NAMES = [
    "Temperature (°C)",
    "Vibration (mm/s)",
    "Operating Hours",
    "Previous Breakdowns",
]


def train_failure_model_with_evaluation() -> tuple[RandomForestClassifier, dict[str, Any]]:
    """Train RandomForestClassifier on 80% split and evaluate on 20% held-out test set."""
    X, y = make_training_data()
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    model = RandomForestClassifier(
        n_estimators=140,
        max_depth=8,
        random_state=42,
        class_weight="balanced",
    )
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    y_prob = model.predict_proba(X_test)[:, 1]
    cm = confusion_matrix(y_test, y_pred)

    feature_importance = [
        {"feature": name, "importance": round(float(imp), 4)}
        for name, imp in sorted(
            zip(FEATURE_NAMES, model.feature_importances_),
            key=lambda item: item[1],
            reverse=True,
        )
    ]

    evaluation = {
        "model_type": "RandomForestClassifier (n_estimators=140, max_depth=8, balanced)",
        "dataset_size": int(len(X)),
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "positive_rate": round(float(np.mean(y)), 4),
        "metrics": {
            "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
            "precision": round(float(precision_score(y_test, y_pred, zero_division=0)), 4),
            "recall": round(float(recall_score(y_test, y_pred, zero_division=0)), 4),
            "f1_score": round(float(f1_score(y_test, y_pred, zero_division=0)), 4),
            "roc_auc": round(float(roc_auc_score(y_test, y_prob)), 4),
        },
        "confusion_matrix": {
            "tn": int(cm[0][0]),
            "fp": int(cm[0][1]),
            "fn": int(cm[1][0]),
            "tp": int(cm[1][1]),
        },
        "feature_importance": feature_importance,
        "calibration_note": (
            "Metrics are computed on a 20% held-out split of synthetic training data (seed=7). "
            "Predicted scores represent model confidence under synthetic rules, not calibrated real-world probabilities."
        ),
    }
    return model, evaluation


def train_failure_model() -> RandomForestClassifier:
    """Backward-compatible helper returning the trained failure classifier."""
    model, _ = train_failure_model_with_evaluation()
    return model


def explain_machines_with_shap(model: RandomForestClassifier) -> list[dict[str, Any]]:
    """Compute per-machine SHAP feature contributions for class 1 (failure risk)."""
    explainer = shap.TreeExplainer(model)
    explanations: list[dict[str, Any]] = []

    for m in machines:
        row = np.array(
            [[m["temperature"], m["vibration"], m["operating_hours"], m["previous_failures"]]],
            dtype=float,
        )
        prob = float(model.predict_proba(row)[0][1])
        shap_vals = explainer.shap_values(row)

        # Handle both SHAP 0.46+ 3D array (n_samples, n_features, n_classes) and list-of-arrays
        if isinstance(shap_vals, list):
            class1_vals = np.asarray(shap_vals[1][0], dtype=float)
            base_val = float(
                explainer.expected_value[1]
                if isinstance(explainer.expected_value, (list, np.ndarray))
                else explainer.expected_value
            )
        elif np.asarray(shap_vals).ndim == 3:
            class1_vals = np.asarray(shap_vals[0, :, 1], dtype=float)
            base_val = float(np.asarray(explainer.expected_value).ravel()[1])
        else:
            class1_vals = np.asarray(shap_vals[0], dtype=float)
            base_val = float(np.asarray(explainer.expected_value).ravel()[0])

        contributions = [
            {
                "feature": fname,
                "value": float(row[0][idx]),
                "shap_value": round(float(class1_vals[idx]), 4),
                "direction": "increases_risk" if class1_vals[idx] >= 0 else "reduces_risk",
            }
            for idx, fname in enumerate(FEATURE_NAMES)
        ]
        contributions.sort(key=lambda c: abs(c["shap_value"]), reverse=True)

        explanations.append(
            {
                "machine_id": m["machine_id"],
                "name": m["name"],
                "line": m["line"],
                "predicted_risk": round(prob, 4),
                "risk_label": "High" if prob >= 0.65 else "Medium" if prob >= 0.35 else "Low",
                "base_value": round(base_val, 4),
                "contributions": contributions,
            }
        )

    return explanations


def train_demand_model():
    """Preserve Phase 1 simple demand regressor for /api/forecast/{part_id}."""
    rng = np.random.default_rng(21)
    X = np.column_stack([rng.integers(1, 31, 500), rng.integers(100, 1000, 500), rng.integers(0, 8, 500)])
    y = np.maximum(1, (X[:, 1] / 100 + X[:, 2] * 2 + rng.normal(0, 2, 500))).astype(int)
    model = RandomForestRegressor(n_estimators=100, random_state=42)
    model.fit(X, y)
    return model
