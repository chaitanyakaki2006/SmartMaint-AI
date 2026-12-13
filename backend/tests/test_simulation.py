"""Unit and API integration tests for SmartMaint AI Phase 1."""

from fastapi.testclient import TestClient

from app.data import dependencies, inventory, machines
from app.graph import build_dependency_graph, get_downstream_impacts
from app.main import app
from app.simulator import simulate_failure

client = TestClient(app)


def test_dependency_propagation_isolated_end_node():
    """Failing the terminal node M-104 must not propagate downstream."""
    graph = build_dependency_graph(machines, dependencies)
    impacts = get_downstream_impacts(graph, "M-104", downtime_hours=12.0)
    assert impacts == []


def test_dependency_propagation_respects_buffers():
    """Short downtime on M-101 within 1.5h buffer should leave M-102 buffered."""
    graph = build_dependency_graph(machines, dependencies)
    impacts = get_downstream_impacts(graph, "M-101", downtime_hours=1.0)
    assert len(impacts) == 3
    assert all(item["effective_downtime_hours"] == 0.0 for item in impacts)
    assert all(item["status"] == "Buffered" for item in impacts)


def test_dependency_propagation_cascades_beyond_buffers():
    """Extended downtime on M-101 cascades through M-102, M-103, and M-104."""
    graph = build_dependency_graph(machines, dependencies)
    impacts = get_downstream_impacts(graph, "M-101", downtime_hours=10.0)
    by_id = {item["machine_id"]: item for item in impacts}

    # M-101 -> M-102 has buffer 1.5h, factor 0.85 => (10 - 1.5) * 0.85 = 7.22h
    assert by_id["M-102"]["status"] == "Disrupted"
    assert by_id["M-102"]["effective_downtime_hours"] == 7.22
    # M-102 -> M-103 cumulative buffer 3.5h, factor 0.85 * 0.75 = 0.6375 => (10 - 3.5) * 0.6375 = 4.14h
    assert by_id["M-103"]["status"] == "Disrupted"
    assert by_id["M-103"]["effective_downtime_hours"] == 4.14
    # M-103 -> M-104 cumulative buffer 4.0h, factor 0.6375 * 0.95 = 0.605625 => (10 - 4.0) * 0.605625 = 3.63h
    assert by_id["M-104"]["status"] == "Disrupted"
    assert by_id["M-104"]["effective_downtime_hours"] == 3.63


def test_production_loss_calculation_direct_and_cascade():
    """Production loss equals direct loss + downstream cascade loss and matches comparison."""
    m103 = next(m for m in machines if m["machine_id"] == "M-103")
    res = simulate_failure(m103, inventory, failure_day=1, downtime_hours=8.0)

    # M-103 direct: 40 u/hr * 8h = 320
    assert res["direct_units_lost"] == 320
    # M-104 downstream: (8 - 0.5) * 0.95 = 7.125h * 18 u/hr = 128
    assert len(res["downstream_affected_machines"]) == 1
    assert res["downstream_affected_machines"][0]["machine_id"] == "M-104"
    assert res["cascade_units_lost"] == 128
    assert res["estimated_production_units_lost"] == 448

    comp = res["normal_vs_simulated"]
    assert comp["normal_output_units"] - comp["simulated_output_units"] == res["estimated_production_units_lost"]
    assert comp["simulated_disrupted_machines"] == 2


def test_spare_part_shortage_calculation_and_override():
    """Spare-part shortage reacts to required repair qty and stock_override."""
    m103 = next(m for m in machines if m["machine_id"] == "M-103")
    # Default SNS-03 stock is 2, required_qty is 2 -> 0 shortage, but below safety stock (5)
    res_default = simulate_failure(m103, inventory, failure_day=2, downtime_hours=6.0)
    assert res_default["spare_parts_required"]["shortage_qty"] == 0
    assert res_default["inventory_status"] == "Below Safety Stock After Repair"

    # Override stock to 0 -> shortage of 2
    res_zero = simulate_failure(m103, inventory, failure_day=2, downtime_hours=6.0, stock_override=0)
    assert res_zero["spare_parts_required"]["shortage_qty"] == 2
    assert res_zero["inventory_status"] == "Shortage"

    # Override stock to 12 -> Available
    res_plenty = simulate_failure(m103, inventory, failure_day=2, downtime_hours=6.0, stock_override=12)
    assert res_plenty["spare_parts_required"]["shortage_qty"] == 0
    assert res_plenty["inventory_status"] == "Available"


def test_api_endpoints_integration():
    """Verify all Phase 1 FastAPI endpoints return valid payloads."""
    assert client.get("/api/health").status_code == 200

    dash = client.get("/api/dashboard")
    assert dash.status_code == 200
    assert dash.json()["summary"]["total_machines"] == 4

    twin = client.get("/api/twin")
    assert twin.status_code == 200
    assert len(twin.json()["machines"]) == 4
    assert len(twin.json()["edges"]) == 3

    sim = client.post(
        "/api/simulate",
        json={"machine_id": "M-102", "failure_day": 3, "downtime_hours": 10, "stock_override": 0},
    )
    assert sim.status_code == 200
    assert sim.json()["spare_parts_required"]["shortage_qty"] == 1

    missing = client.post("/api/simulate", json={"machine_id": "M-999", "failure_day": 1, "downtime_hours": 4})
    assert missing.status_code == 404
