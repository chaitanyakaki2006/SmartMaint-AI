"""Unit and API integration tests for SmartMaint AI Phase 3."""

from fastapi.testclient import TestClient

from app.data import inventory, machines
from app.main import app, failure_model
from app.recovery import generate_recovery_plan
from app.simulator import compare_preventive_vs_reactive, simulate_multi_machine_failure

client = TestClient(app)


def test_simultaneous_multi_machine_failure_propagation():
    """Simultaneous failures on M-101 (4h) and M-103 (8h) combine without double-counting M-104."""
    res = simulate_multi_machine_failure(
        failures=[
            {"machine_id": "M-101", "downtime_hours": 4.0},
            {"machine_id": "M-103", "downtime_hours": 8.0},
        ],
        inventory=inventory,
    )
    assert res["failed_machine_ids"] == ["M-101", "M-103"]
    by_id = {d["machine_id"]: d for d in res["disrupted_machines"]}
    # M-102 gets cascade from M-101: (4.0 - 1.5) * 0.85 = 2.12h
    assert by_id["M-102"]["effective_downtime_hours"] == 2.12
    # M-103 is direct 8.0h (not overridden by smaller M-101 cascade)
    assert by_id["M-103"]["effective_downtime_hours"] == 8.0
    # M-104 gets max cascade from M-103: (8.0 - 0.5) * 0.95 = 7.12h
    assert by_id["M-104"]["effective_downtime_hours"] == 7.12
    assert res["total_units_lost"] == res["direct_units_lost"] + res["cascade_units_lost"]


def test_preventive_vs_reactive_comparison():
    """Preventive maintenance yields lower downtime and cost than reactive breakdown."""
    m103 = next(m for m in machines if m["machine_id"] == "M-103")
    res = compare_preventive_vs_reactive(m103, inventory, reactive_downtime_hours=8.0)
    assert res["preventive"]["planned_downtime_hours"] < res["reactive"]["emergency_downtime_hours"]
    assert res["preventive"]["estimated_total_cost_usd"] < res["reactive"]["estimated_total_cost_usd"]
    assert res["comparison"]["estimated_cost_savings_usd"] > 0
    assert res["comparison"]["production_units_saved"] > 0


def test_recovery_recommendations_engine():
    """Recovery engine returns ranked actions with explanations and expected impact."""
    plan = generate_recovery_plan(failure_model, target_machine_id="M-103", downtime_hours=8.0)
    assert plan["focus_machine_id"] == "M-103"
    recs = plan["recommendations"]
    assert len(recs) >= 3
    assert [r["rank"] for r in recs] == list(range(1, len(recs) + 1))
    assert all(r["why_selected"] and r["expected_impact"] for r in recs)


def test_phase3_api_endpoints():
    """Verify all Phase 3 FastAPI endpoints return valid responses."""
    multi = client.post(
        "/api/simulate/multi",
        json={"failures": [{"machine_id": "M-101", "downtime_hours": 4}, {"machine_id": "M-103", "downtime_hours": 8}]},
    )
    assert multi.status_code == 200
    assert multi.json()["total_units_lost"] > 0

    comp = client.post(
        "/api/scenarios/compare",
        json={
            "scenarios": [
                {"name": "M-103 8h Outage", "failures": [{"machine_id": "M-103", "downtime_hours": 8}]},
                {"name": "M-101 4h Outage", "failures": [{"machine_id": "M-101", "downtime_hours": 4}]},
            ]
        },
    )
    assert comp.status_code == 200
    assert len(comp.json()["scenarios"]) == 2

    strat = client.post("/api/strategy/compare", json={"machine_id": "M-103", "reactive_downtime_hours": 8})
    assert strat.status_code == 200
    assert strat.json()["comparison"]["estimated_cost_savings_usd"] > 0

    rec = client.get("/api/recovery/recommendations?machine_id=M-103&downtime_hours=8")
    assert rec.status_code == 200
    assert len(rec.json()["recommendations"]) >= 3

    demo = client.get("/api/demo/guided")
    assert demo.status_code == 200
    assert demo.json()["total_steps"] == 9
    assert demo.json()["primary_machine_id"] == "M-103"
