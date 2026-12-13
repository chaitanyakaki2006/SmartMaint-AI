"""FastAPI application for SmartMaint AI Phase 1."""

from __future__ import annotations

from contextlib import asynccontextmanager
import csv
import io
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.assistant import answer_operations_question
from app.data import make_sensor_history
from app.database import Base, SessionLocal, engine, get_db, validate_db_connection
from app.demo import get_guided_demo_flow
from app.forecasting import get_all_forecasts
from app.graph import build_dependency_graph, get_downstream_ids, get_upstream_ids
from app.maintenance import compute_maintenance_schedule
from app.models import (
    explain_machines_with_shap,
    train_demand_model,
    train_failure_model_with_evaluation,
)
from app.recovery import generate_recovery_plan
from app.repository import (
    create_maintenance_record,
    fetch_dependencies,
    fetch_inventory,
    fetch_inventory_transactions,
    fetch_machines,
    fetch_maintenance_records,
    fetch_simulation_history,
    get_db_counts,
    save_simulation_history,
    update_part_stock,
)
from app.seed import seed_database
from app.simulator import (
    compare_preventive_vs_reactive,
    simulate_failure,
    simulate_multi_machine_failure,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_database(db)
    yield


app = FastAPI(title="SmartMaint AI API", version="0.4.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

failure_model, failure_evaluation = train_failure_model_with_evaluation()
demand_model = train_demand_model()


class Scenario(BaseModel):
    machine_id: str
    failure_day: int = Field(default=1, ge=0, le=30)
    downtime_hours: float = Field(default=8.0, gt=0, le=168)
    stock_override: Optional[int] = Field(default=None, ge=0, le=500)


class AssistantQuery(BaseModel):
    question: str = Field(..., min_length=2, max_length=500)


class FailureSpec(BaseModel):
    machine_id: str
    downtime_hours: float = Field(default=8.0, gt=0, le=168)


class MultiScenarioRequest(BaseModel):
    failures: list[FailureSpec] = Field(..., min_length=1)
    stock_overrides: Optional[dict[str, int]] = None


class NamedScenario(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    failures: list[FailureSpec] = Field(..., min_length=1)
    stock_overrides: Optional[dict[str, int]] = None


class CompareScenariosRequest(BaseModel):
    scenarios: list[NamedScenario] = Field(..., min_length=2, max_length=5)


class StrategyRequest(BaseModel):
    machine_id: str
    reactive_downtime_hours: float = Field(default=8.0, gt=0, le=168)


class StockUpdateRequest(BaseModel):
    stock: int = Field(..., ge=0, le=10000)
    reason: str = Field(default="Manual stock adjustment", min_length=2, max_length=160)


class MaintenanceRecordCreate(BaseModel):
    machine_id: str
    event_type: str = Field(default="Preventive Service", min_length=2, max_length=64)
    severity: str = Field(default="Info", min_length=2, max_length=32)
    description: str = Field(..., min_length=3, max_length=500)
    technician: str = Field(default="Plant Maint Team", min_length=2, max_length=80)
    status: str = Field(default="Completed", min_length=2, max_length=32)
    downtime_hours: float = Field(default=0.0, ge=0, le=168)


def _enrich_machines(db: Session):
    machines_list = fetch_machines(db)
    deps_list = fetch_dependencies(db)
    inv_list = fetch_inventory(db)
    graph = build_dependency_graph(machines_list, deps_list)
    enriched = []
    for m in machines_list:
        features = [[m["temperature"], m["vibration"], m["operating_hours"], m["previous_failures"]]]
        risk = float(failure_model.predict_proba(features)[0][1])
        risk_label = "High" if risk >= 0.65 else "Medium" if risk >= 0.35 else "Low"
        part = next((p for p in inv_list if p["part_id"] == m["part_id"]), None)
        enriched.append(
            {
                **m,
                "failure_risk": round(risk, 3),
                "risk_label": risk_label,
                "health_status": (
                    "Critical" if risk_label == "High" else "Warning" if risk_label == "Medium" else "Healthy"
                ),
                "upstream_ids": get_upstream_ids(graph, m["machine_id"]),
                "downstream_ids": get_downstream_ids(graph, m["machine_id"]),
                "utilization_pct": round(min(97.0, 52.0 + m["units_per_hour"] * 0.85 + m["operating_hours"] / 120.0), 1),
                "required_part": part,
            }
        )
    return enriched


@app.get("/api/health")
def health(db: Session = Depends(get_db)):
    db_status = validate_db_connection(engine)
    return {
        "status": "ok",
        "project": "SmartMaint AI",
        "phase": 4,
        "database": db_status,
    }


@app.get("/api/db/status")
def get_database_status(db: Session = Depends(get_db)):
    status = validate_db_connection(engine)
    counts = get_db_counts(db) if status.get("connected") else {}
    return {**status, "counts": counts}


@app.get("/api/machines")
def get_machines(db: Session = Depends(get_db)):
    return _enrich_machines(db)


@app.get("/api/inventory")
def get_inventory(db: Session = Depends(get_db)):
    inv_list = fetch_inventory(db)
    enriched_inv = []
    for p in inv_list:
        shortage_vs_safety = max(0, p["safety_stock"] - p["stock"])
        status = (
            "Critical Shortage"
            if p["stock"] <= p["min_stock"]
            else "Below Safety"
            if p["stock"] < p["safety_stock"]
            else "Healthy"
        )
        enriched_inv.append(
            {
                **p,
                "shortage_vs_safety": shortage_vs_safety,
                "stock_status": status,
            }
        )
    return enriched_inv


@app.patch("/api/inventory/{part_id}")
def patch_inventory_stock(part_id: str, payload: StockUpdateRequest, db: Session = Depends(get_db)):
    updated = update_part_stock(db, part_id=part_id, new_stock=payload.stock, reason=payload.reason)
    if not updated:
        raise HTTPException(status_code=404, detail=f"Unknown part_id: {part_id}")
    return updated


@app.get("/api/inventory/transactions")
def get_inventory_transactions_route(limit: int = 25, db: Session = Depends(get_db)):
    return fetch_inventory_transactions(db, limit=limit)


@app.get("/api/twin")
def get_digital_twin(db: Session = Depends(get_db)):
    enriched_machines = _enrich_machines(db)
    deps_list = fetch_dependencies(db)
    lines = sorted(list({m["line"] for m in enriched_machines}))
    return {
        "machines": enriched_machines,
        "edges": deps_list,
        "lines": lines,
        "note": "Directed dependency graph persisted in MySQL with WIP buffer hours; model scores are from synthetic training data.",
    }


@app.get("/api/events")
def get_events(db: Session = Depends(get_db)):
    return fetch_maintenance_records(db, limit=25)


@app.post("/api/maintenance/records")
def post_maintenance_record(payload: MaintenanceRecordCreate, db: Session = Depends(get_db)):
    created = create_maintenance_record(
        db=db,
        machine_id=payload.machine_id,
        event_type=payload.event_type,
        severity=payload.severity,
        description=payload.description,
        technician=payload.technician,
        status=payload.status,
        downtime_hours=payload.downtime_hours,
    )
    if not created:
        raise HTTPException(status_code=404, detail=f"Unknown machine_id: {payload.machine_id}")
    return created


@app.get("/api/dashboard")
def get_dashboard(db: Session = Depends(get_db)):
    enriched_machines = _enrich_machines(db)
    enriched_inv = get_inventory(db)
    recent_events = fetch_maintenance_records(db, limit=15)

    healthy = sum(1 for m in enriched_machines if m["health_status"] == "Healthy")
    warning = sum(1 for m in enriched_machines if m["health_status"] == "Warning")
    critical = sum(1 for m in enriched_machines if m["health_status"] == "Critical")

    low_stock_items = [p for p in enriched_inv if p["stock"] < p["safety_stock"]]
    critical_alerts = [
        {
            "id": f"ALT-{m['machine_id']}",
            "machine_id": m["machine_id"],
            "title": f"{m['machine_id']} · {m['name']} elevated failure risk",
            "severity": m["health_status"],
            "detail": f"Model score {round(m['failure_risk'] * 100)}% | Temp {m['temperature']}°C | Vib {m['vibration']} mm/s",
        }
        for m in enriched_machines
        if m["health_status"] in ("Critical", "Warning")
    ]

    avg_risk = round(
        sum(m["failure_risk"] for m in enriched_machines) / max(1, len(enriched_machines)),
        3,
    )
    total_rated_output_hr = sum(m["units_per_hour"] for m in enriched_machines)
    at_risk_output_hr = sum(
        m["units_per_hour"] for m in enriched_machines if m["health_status"] == "Critical"
    )

    return {
        "summary": {
            "total_machines": len(enriched_machines),
            "healthy_machines": healthy,
            "warning_machines": warning,
            "critical_machines": critical,
            "inventory_alerts": len(low_stock_items),
            "total_skus": len(enriched_inv),
            "average_failure_risk": avg_risk,
            "production_risk_level": "Elevated" if critical > 0 else "Moderate" if warning > 0 else "Low",
            "total_rated_units_per_hour": total_rated_output_hr,
            "at_risk_units_per_hour": at_risk_output_hr,
        },
        "alerts": critical_alerts,
        "inventory_shortages": low_stock_items,
        "recent_events": recent_events,
        "disclaimer": "All KPIs and model scores are derived from persistent synthetic demonstration data.",
    }


@app.post("/api/simulate")
def simulate(scenario: Scenario, db: Session = Depends(get_db)):
    machines_list = fetch_machines(db)
    deps_list = fetch_dependencies(db)
    inv_list = fetch_inventory(db)
    machine = next((m for m in machines_list if m["machine_id"] == scenario.machine_id), None)
    if not machine:
        raise HTTPException(status_code=404, detail=f"Unknown machine_id: {scenario.machine_id}")
    result = simulate_failure(
        machine=machine,
        inventory=inv_list,
        failure_day=scenario.failure_day,
        downtime_hours=scenario.downtime_hours,
        stock_override=scenario.stock_override,
        machines_list=machines_list,
        edges_list=deps_list,
    )
    sim_id = save_simulation_history(
        db=db,
        simulation_type="single",
        machine_ids=scenario.machine_id,
        downtime_hours=scenario.downtime_hours,
        estimated_units_lost=result["estimated_production_units_lost"],
        shortage_qty=result["spare_parts_required"]["shortage_qty"],
        summary_note=result["estimated_recovery_note"],
    )
    result["simulation_id"] = sim_id
    return result


@app.get("/api/simulations/history")
def get_simulations_history(limit: int = 20, db: Session = Depends(get_db)):
    return fetch_simulation_history(db, limit=limit)


@app.get("/api/forecast/{part_id}")
def forecast(part_id: str, db: Session = Depends(get_db)):
    inv_list = fetch_inventory(db)
    part = next((p for p in inv_list if p["part_id"] == part_id), None)
    if not part:
        raise HTTPException(status_code=404, detail=f"Unknown part_id: {part_id}")
    prediction = max(1, int(round(demand_model.predict([[30, 500, 2]])[0])))
    return {
        "part_id": part_id,
        "forecast_30_day_demand": prediction,
        "current_stock": part["stock"],
        "suggested_reorder": max(0, prediction + part["safety_stock"] - part["stock"]),
        "note": "Demo estimate from synthetic training data; validate with real factory history.",
    }


@app.get("/api/ml/insights")
def get_ml_insights():
    return {
        "evaluation": failure_evaluation,
        "machine_explanations": explain_machines_with_shap(failure_model),
    }


@app.get("/api/forecast")
def get_forecasts():
    return get_all_forecasts()


@app.get("/api/maintenance/schedule")
def get_maintenance_schedule():
    return compute_maintenance_schedule(failure_model)


@app.post("/api/assistant")
def ask_assistant(payload: AssistantQuery):
    return answer_operations_question(payload.question, failure_model)


@app.get("/api/analytics")
def get_analytics(db: Session = Depends(get_db)):
    enriched_machines = _enrich_machines(db)
    machines_list = fetch_machines(db)
    deps_list = fetch_dependencies(db)
    inv_list = fetch_inventory(db)
    events_list = fetch_maintenance_records(db, limit=50)
    forecasts = get_all_forecasts()
    schedule_data = compute_maintenance_schedule(failure_model)

    risk_distribution = [
        {"tier": "Low (<35%)", "count": sum(1 for m in enriched_machines if m["risk_label"] == "Low")},
        {"tier": "Medium (35-64%)", "count": sum(1 for m in enriched_machines if m["risk_label"] == "Medium")},
        {"tier": "High (>=65%)", "count": sum(1 for m in enriched_machines if m["risk_label"] == "High")},
    ]

    production_loss_analysis = []
    for m in machines_list:
        sim = simulate_failure(m, inv_list, failure_day=1, downtime_hours=8.0, machines_list=machines_list, edges_list=deps_list)
        production_loss_analysis.append(
            {
                "machine_id": m["machine_id"],
                "name": m["name"],
                "direct_loss": sim["direct_units_lost"],
                "cascade_loss": sim["cascade_units_lost"],
                "total_loss": sim["estimated_production_units_lost"],
            }
        )

    parts_consumption_summary = [
        {
            "part_id": item["part_id"],
            "name": item["name"],
            "historical_30d": item["total_30d_historical"],
            "forecast_30d": item["forecast_30d"],
            "current_stock": next((p["stock"] for p in inv_list if p["part_id"] == item["part_id"]), item["current_stock"]),
            "reorder_point": item["reorder_point"],
        }
        for item in forecasts["items"]
    ]

    return {
        "risk_distribution": risk_distribution,
        "sensor_trends": make_sensor_history(),
        "parts_consumption": parts_consumption_summary,
        "production_loss_analysis": production_loss_analysis,
        "maintenance_performance": {
            "events_logged": len(events_list),
            "scheduled_hours": schedule_data["summary"]["total_estimated_hours"],
            "weekly_capacity_hours": schedule_data["summary"]["weekly_technician_capacity_hours"],
            "immediate_tasks": schedule_data["summary"]["immediate_count"],
        },
        "note": "Analytics combine MySQL-persisted machine/inventory/event data with synthetic 14-day sensor trends and 8h reference outage simulations.",
    }


@app.get("/api/reports/export/{report_type}")
def export_report_csv(report_type: str, db: Session = Depends(get_db)):
    output = io.StringIO()
    writer = csv.writer(output)

    if report_type == "machines":
        rows = _enrich_machines(db)
        writer.writerow(["machine_id", "name", "line", "stage", "temperature_c", "vibration_mms", "operating_hours", "failure_risk", "risk_label", "criticality"])
        for r in rows:
            writer.writerow([r["machine_id"], r["name"], r["line"], r["stage"], r["temperature"], r["vibration"], r["operating_hours"], r["failure_risk"], r["risk_label"], r["criticality"]])
    elif report_type == "forecasts":
        rows = get_all_forecasts()["items"]
        writer.writerow(["part_id", "name", "current_stock", "safety_stock", "reorder_point", "forecast_7d", "forecast_15d", "forecast_30d", "recommended_qty", "shortage_prediction"])
        for r in rows:
            writer.writerow([r["part_id"], r["name"], r["current_stock"], r["safety_stock"], r["reorder_point"], r["forecast_7d"], r["forecast_15d"], r["forecast_30d"], r["recommended_procurement_qty"], r["shortage_prediction"]])
    elif report_type == "maintenance":
        rows = compute_maintenance_schedule(failure_model)["schedule"]
        writer.writerow(["rank", "machine_id", "name", "line", "priority_score", "priority_tier", "recommended_window", "assigned_technician", "spare_part_status"])
        for r in rows:
            writer.writerow([r["rank"], r["machine_id"], r["name"], r["line"], r["priority_score"], r["priority_tier"], r["recommended_window"], r["assigned_technician"], r["spare_part_status"]])
    else:
        raise HTTPException(status_code=404, detail=f"Unknown report_type: {report_type}")

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=smartmaint_{report_type}_report.csv"},
    )


@app.post("/api/simulate/multi")
def simulate_multi(payload: MultiScenarioRequest, db: Session = Depends(get_db)):
    machines_list = fetch_machines(db)
    deps_list = fetch_dependencies(db)
    inv_list = fetch_inventory(db)
    known_ids = {m["machine_id"] for m in machines_list}
    for f in payload.failures:
        if f.machine_id not in known_ids:
            raise HTTPException(status_code=404, detail=f"Unknown machine_id: {f.machine_id}")
    res = simulate_multi_machine_failure(
        failures=[f.model_dump() for f in payload.failures],
        inventory=inv_list,
        stock_overrides=payload.stock_overrides,
        machines_list=machines_list,
        edges_list=deps_list,
    )
    save_simulation_history(
        db=db,
        simulation_type="multi",
        machine_ids=", ".join(res["failed_machine_ids"]),
        downtime_hours=res["max_direct_downtime_hours"],
        estimated_units_lost=res["total_units_lost"],
        shortage_qty=res["total_part_shortage"],
        summary_note=f"Simultaneous outage across {', '.join(res['failed_machine_ids'])} affecting {len(res['disrupted_machines'])} machine(s).",
    )
    return res


@app.post("/api/scenarios/compare")
def compare_what_if_scenarios(payload: CompareScenariosRequest, db: Session = Depends(get_db)):
    machines_list = fetch_machines(db)
    deps_list = fetch_dependencies(db)
    inv_list = fetch_inventory(db)
    known_ids = {m["machine_id"] for m in machines_list}
    results = []
    for sc in payload.scenarios:
        for f in sc.failures:
            if f.machine_id not in known_ids:
                raise HTTPException(status_code=404, detail=f"Unknown machine_id: {f.machine_id}")
        sim = simulate_multi_machine_failure(
            failures=[f.model_dump() for f in sc.failures],
            inventory=inv_list,
            stock_overrides=sc.stock_overrides,
            machines_list=machines_list,
            edges_list=deps_list,
        )
        results.append({"name": sc.name, **sim})
    return {
        "scenarios": results,
        "note": "All scenario metrics are computed by the backend directed dependency simulation engine.",
    }


@app.post("/api/strategy/compare")
def compare_maintenance_strategy(payload: StrategyRequest, db: Session = Depends(get_db)):
    machines_list = fetch_machines(db)
    inv_list = fetch_inventory(db)
    machine = next((m for m in machines_list if m["machine_id"] == payload.machine_id), None)
    if not machine:
        raise HTTPException(status_code=404, detail=f"Unknown machine_id: {payload.machine_id}")
    res = compare_preventive_vs_reactive(
        machine=machine,
        inventory=inv_list,
        reactive_downtime_hours=payload.reactive_downtime_hours,
    )
    save_simulation_history(
        db=db,
        simulation_type="strategy",
        machine_ids=payload.machine_id,
        downtime_hours=payload.reactive_downtime_hours,
        estimated_units_lost=res["reactive"]["estimated_units_lost"],
        shortage_qty=res["reactive"]["parts_shortage"],
        estimated_cost_savings_usd=res["comparison"]["estimated_cost_savings_usd"],
        summary_note=f"Preventive vs Reactive on {payload.machine_id}: est. savings ${res['comparison']['estimated_cost_savings_usd']}.",
    )
    return res


@app.get("/api/recovery/recommendations")
def get_recovery_recommendations(
    machine_id: Optional[str] = None,
    downtime_hours: float = 8.0,
    db: Session = Depends(get_db),
):
    machines_list = fetch_machines(db)
    if machine_id is not None and not any(m["machine_id"] == machine_id for m in machines_list):
        raise HTTPException(status_code=404, detail=f"Unknown machine_id: {machine_id}")
    return generate_recovery_plan(failure_model, target_machine_id=machine_id, downtime_hours=downtime_hours)


@app.get("/api/demo/guided")
def get_guided_demo(db: Session = Depends(get_db)):
    return get_guided_demo_flow(failure_model, lambda: _enrich_machines(db))
