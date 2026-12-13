"""Database-backed unit and API integration tests for SmartMaint AI Phase 4."""

from __future__ import annotations

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db, validate_db_connection
from app.main import app
from app.repository import get_db_counts
from app.seed import seed_database

# Isolated in-memory SQLite engine for deterministic, fast DB-backed tests
test_engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def _setup_test_db():
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    with TestingSessionLocal() as db:
        seed_database(db)


def _override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


def test_database_connection_validation():
    """validate_db_connection returns connected=True on valid SQLAlchemy engine."""
    _setup_test_db()
    status = validate_db_connection(test_engine)
    assert status["connected"] is True
    assert status["dialect"] == "sqlite"


def test_seeding_idempotency_prevents_duplicates():
    """Running seed_database twice must not insert duplicate records."""
    _setup_test_db()
    with TestingSessionLocal() as db:
        second_run = seed_database(db)
        counts = get_db_counts(db)
    assert all(v == 0 for v in second_run.values())
    assert counts["machines"] == 4
    assert counts["spare_parts"] == 4
    assert counts["dependencies"] == 3


def test_inventory_update_and_transaction_audit():
    """PATCH /api/inventory/{part_id} persists new stock and logs an audit transaction."""
    _setup_test_db()
    app.dependency_overrides[get_db] = _override_get_db
    try:
        client = TestClient(app)
        res = client.patch(
            "/api/inventory/SNS-03",
            json={"stock": 9, "reason": "Emergency restock"},
        )
        assert res.status_code == 200
        assert res.json()["stock"] == 9
        assert res.json()["previous_stock"] == 2

        inv = client.get("/api/inventory").json()
        sns = next(p for p in inv if p["part_id"] == "SNS-03")
        assert sns["stock"] == 9

        txs = client.get("/api/inventory/transactions").json()
        assert txs[0]["part_id"] == "SNS-03"
        assert txs[0]["delta_qty"] == 7
        assert txs[0]["new_stock"] == 9
    finally:
        app.dependency_overrides.clear()


def test_maintenance_record_persistence():
    """POST /api/maintenance/records persists new records and appears in /api/events."""
    _setup_test_db()
    app.dependency_overrides[get_db] = _override_get_db
    try:
        client = TestClient(app)
        res = client.post(
            "/api/maintenance/records",
            json={
                "machine_id": "M-103",
                "event_type": "Preventive Service",
                "severity": "Info",
                "description": "Replaced proximity sensor and recalibrated arm.",
                "technician": "A. Sharma",
                "status": "Completed",
                "downtime_hours": 3.5,
            },
        )
        assert res.status_code == 200
        assert res.json()["machine_id"] == "M-103"

        events = client.get("/api/events").json()
        assert any("Replaced proximity sensor" in e["description"] for e in events)
    finally:
        app.dependency_overrides.clear()


def test_simulation_history_persistence():
    """Running simulations and strategy comparisons persists entries to simulation_history."""
    _setup_test_db()
    app.dependency_overrides[get_db] = _override_get_db
    try:
        client = TestClient(app)
        sim = client.post(
            "/api/simulate",
            json={"machine_id": "M-103", "failure_day": 1, "downtime_hours": 8},
        )
        assert sim.status_code == 200
        assert "simulation_id" in sim.json()

        strat = client.post(
            "/api/strategy/compare",
            json={"machine_id": "M-103", "reactive_downtime_hours": 8},
        )
        assert strat.status_code == 200

        history = client.get("/api/simulations/history").json()
        assert len(history) == 2
        types = {h["simulation_type"] for h in history}
        assert types == {"single", "strategy"}
    finally:
        app.dependency_overrides.clear()
