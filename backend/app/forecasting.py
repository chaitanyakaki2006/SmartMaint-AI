"""Spare-parts demand forecasting (7, 15, and 30 days) with baseline vs. ML comparison."""

from __future__ import annotations

import math
from typing import Any

import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error

from app.data import inventory, machines, make_consumption_history


def _build_lag_features(series: list[int], window: int = 7):
    """Build supervised lag features from a daily consumption series."""
    X, y = [], []
    for idx in range(window, len(series)):
        recent = series[idx - window : idx]
        day_of_week = idx % 7
        rolling_mean = float(np.mean(recent))
        rolling_std = float(np.std(recent))
        X.append([rolling_mean, rolling_std, float(recent[-1]), float(day_of_week)])
        y.append(float(series[idx]))
    return np.array(X, dtype=float), np.array(y, dtype=float)


def forecast_part_demand(part: dict[str, Any], history_rows: list[dict[str, Any]]) -> dict[str, Any]:
    """Compute 7, 15, and 30-day demand forecasts using Baseline Moving Average vs. RandomForest."""
    series = [int(r["consumed"]) for r in history_rows]
    total_days = len(series)

    # Hold out last 14 days to compare Baseline vs. ML on actual MAE
    eval_horizon = min(14, max(5, total_days // 4))
    train_series = series[:-eval_horizon]
    test_series = series[-eval_horizon:]

    # Baseline: 14-day trailing mean daily consumption
    baseline_train_rate = float(np.mean(train_series[-14:]))
    baseline_eval_preds = np.full(len(test_series), baseline_train_rate)
    baseline_mae = round(float(mean_absolute_error(test_series, baseline_eval_preds)), 3)

    # ML: RandomForestRegressor on lag features
    X_all, y_all = _build_lag_features(series, window=7)
    split_idx = max(5, len(X_all) - eval_horizon)
    X_train, y_train = X_all[:split_idx], y_all[:split_idx]
    X_test, y_test = X_all[split_idx:], y_all[split_idx:]

    rf = RandomForestRegressor(n_estimators=80, max_depth=6, random_state=42)
    rf.fit(X_train, y_train)
    ml_eval_preds = rf.predict(X_test)
    ml_mae = round(float(mean_absolute_error(y_test, ml_eval_preds)), 3)

    # Retrain on full history for forward forecast
    rf.fit(X_all, y_all)
    rolling_buf = list(series[-7:])
    ml_daily_forecasts: list[float] = []
    for step in range(30):
        day_of_week = (total_days + step) % 7
        feats = np.array(
            [[float(np.mean(rolling_buf)), float(np.std(rolling_buf)), float(rolling_buf[-1]), float(day_of_week)]]
        )
        pred_day = max(0.0, float(rf.predict(feats)[0]))
        ml_daily_forecasts.append(pred_day)
        rolling_buf = rolling_buf[1:] + [int(round(pred_day))]

    baseline_daily_rate = float(np.mean(series[-14:]))

    def _horizon_pair(days: int) -> dict[str, int]:
        ml_val = max(1, int(math.ceil(sum(ml_daily_forecasts[:days]))))
        base_val = max(1, int(math.ceil(baseline_daily_rate * days)))
        return {"ml": ml_val, "baseline": base_val}

    h7 = _horizon_pair(7)
    h15 = _horizon_pair(15)
    h30 = _horizon_pair(30)

    # Select whichever model achieved lower held-out MAE as primary daily rate
    better_model = "RandomForest" if ml_mae <= baseline_mae else "MovingAverage"
    primary_30d = h30["ml"] if better_model == "RandomForest" else h30["baseline"]
    primary_15d = h15["ml"] if better_model == "RandomForest" else h15["baseline"]
    primary_7d = h7["ml"] if better_model == "RandomForest" else h7["baseline"]
    avg_daily = round(primary_30d / 30.0, 2)

    lead_time = int(part["lead_time_days"])
    safety = int(part["safety_stock"])
    stock = int(part["stock"])
    reorder_point = int(math.ceil(avg_daily * lead_time)) + safety
    recommended_qty = max(0, primary_30d + safety - stock)

    if stock <= part["min_stock"] or stock < primary_15d:
        shortage_prediction = "Immediate Shortage Risk"
    elif stock < reorder_point:
        shortage_prediction = "Below Reorder Point"
    elif stock < primary_30d + safety:
        shortage_prediction = "Watch"
    else:
        shortage_prediction = "Adequate"

    linked_machines = [m["machine_id"] for m in machines if m["part_id"] == part["part_id"]]

    return {
        "part_id": part["part_id"],
        "name": part["name"],
        "supplier": part["supplier"],
        "criticality": part["criticality"],
        "linked_machines": linked_machines,
        "current_stock": stock,
        "safety_stock": safety,
        "min_stock": part["min_stock"],
        "lead_time_days": lead_time,
        "unit_cost": part["unit_cost"],
        "avg_daily_demand": avg_daily,
        "reorder_point": reorder_point,
        "recommended_procurement_qty": recommended_qty,
        "estimated_procurement_cost": recommended_qty * int(part["unit_cost"]),
        "shortage_prediction": shortage_prediction,
        "forecast_7d": primary_7d,
        "forecast_15d": primary_15d,
        "forecast_30d": primary_30d,
        "model_comparison": {
            "selected_model": better_model,
            "baseline_mae": baseline_mae,
            "ml_mae": ml_mae,
            "horizons": {
                "d7": h7,
                "d15": h15,
                "d30": h30,
            },
        },
        "historical_consumption": history_rows[-30:],
        "total_30d_historical": sum(r["consumed"] for r in history_rows[-30:]),
    }


def get_all_forecasts() -> dict[str, Any]:
    """Return demand forecasts and procurement recommendations for all spare parts."""
    history_map = make_consumption_history()
    items = [forecast_part_demand(part, history_map[part["part_id"]]) for part in inventory]
    at_risk_count = sum(
        1 for item in items if item["shortage_prediction"] in ("Immediate Shortage Risk", "Below Reorder Point")
    )
    return {
        "items": items,
        "summary": {
            "total_skus": len(items),
            "skus_needing_reorder": sum(1 for i in items if i["recommended_procurement_qty"] > 0),
            "shortage_risk_skus": at_risk_count,
            "total_recommended_spend": sum(i["estimated_procurement_cost"] for i in items),
        },
        "note": (
            "Forecasts compare a 14-day Moving Average baseline against a RandomForestRegressor on synthetic "
            "60-day consumption history (seed=19), selecting the lower held-out MAE model per SKU."
        ),
    }
