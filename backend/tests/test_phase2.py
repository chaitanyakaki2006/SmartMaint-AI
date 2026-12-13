"""Unit and API integration tests for SmartMaint AI Phase 2 Intelligence Layer."""

from fastapi.testclient import TestClient

from app.assistant import answer_operations_question
from app.forecasting import get_all_forecasts
from app.main import app, failure_model
from app.maintenance import compute_maintenance_schedule
from app.models import explain_machines_with_shap, train_failure_model_with_evaluation

client = TestClient(app)


def test_ml_evaluation_and_shap_explanations():
    """Verify held-out ML metrics and per-machine SHAP explanations."""
    model, evaluation = train_failure_model_with_evaluation()
    metrics = evaluation["metrics"]
    for key in ("accuracy", "precision", "recall", "f1_score", "roc_auc"):
        assert 0.0 <= metrics[key] <= 1.0

    cm = evaluation["confusion_matrix"]
    assert cm["tn"] + cm["fp"] + cm["fn"] + cm["tp"] == evaluation["test_samples"]
    assert len(evaluation["feature_importance"]) == 4

    explanations = explain_machines_with_shap(model)
    assert len(explanations) == 4
    for exp in explanations:
        assert len(exp["contributions"]) == 4
        assert 0.0 <= exp["predicted_risk"] <= 1.0


def test_forecast_and_reorder_calculations():
    """Verify 7/15/30-day forecasts, baseline vs ML comparison, and reorder math."""
    data = get_all_forecasts()
    assert len(data["items"]) == 4
    for item in data["items"]:
        assert item["forecast_7d"] <= item["forecast_15d"] <= item["forecast_30d"]
        expected_reorder = max(0, item["forecast_30d"] + item["safety_stock"] - item["current_stock"])
        assert item["recommended_procurement_qty"] == expected_reorder
        assert item["reorder_point"] >= item["safety_stock"]
        assert item["model_comparison"]["selected_model"] in ("RandomForest", "MovingAverage")


def test_maintenance_priority_scoring_and_ranking():
    """Verify maintenance schedule ranks machines descending by priority_score."""
    res = compute_maintenance_schedule(failure_model)
    schedule = res["schedule"]
    assert len(schedule) == 4
    scores = [item["priority_score"] for item in schedule]
    assert scores == sorted(scores, reverse=True)
    # M-103 has highest risk (91C, 7.2 mm/s, 4 prior failures, criticality 98)
    assert schedule[0]["machine_id"] == "M-103"
    assert len(schedule[0]["explanations"]) >= 3


def test_assistant_grounded_responses():
    """Verify assistant answers maintenance, simulation, and procurement questions from live data."""
    ans_maint = answer_operations_question("Which machine needs maintenance first?", failure_model)
    assert ans_maint["intent"] == "maintenance_priority"
    assert "M-103" in ans_maint["answer"]

    ans_sim = answer_operations_question("What happens if M-103 fails tomorrow?", failure_model)
    assert ans_sim["intent"] == "what_if_simulation"
    assert "448" in ans_sim["answer"]

    ans_parts = answer_operations_question("Which spare parts should we purchase?", failure_model)
    assert ans_parts["intent"] == "spare_parts_procurement"
    assert "SNS-03" in ans_parts["answer"]


def test_phase2_api_endpoints_and_csv_export():
    """Verify all Phase 2 REST endpoints and CSV downloads."""
    assert client.get("/api/ml/insights").status_code == 200
    assert client.get("/api/forecast").status_code == 200
    assert client.get("/api/maintenance/schedule").status_code == 200
    assert client.get("/api/analytics").status_code == 200

    chat = client.post("/api/assistant", json={"question": "Which production line has the highest risk?"})
    assert chat.status_code == 200
    assert "Line" in chat.json()["answer"]

    csv_res = client.get("/api/reports/export/forecasts")
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "part_id,name,current_stock" in csv_res.text
