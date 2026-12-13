"""Database repository helpers bridging SQLAlchemy ORM and SmartMaint AI services."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy.orm import Session

from app.db_models import (
    InventoryTransactionModel,
    MachineDependencyModel,
    MachineModel,
    MaintenanceRecordModel,
    SensorReadingModel,
    SimulationHistoryModel,
    SparePartModel,
)


def fetch_machines(db: Session) -> list[dict[str, Any]]:
    rows = db.query(MachineModel).order_by(MachineModel.machine_id).all()
    return [
        {
            "machine_id": m.machine_id,
            "name": m.name,
            "line": m.line,
            "stage": m.stage,
            "machine_type": m.machine_type,
            "temperature": m.temperature,
            "vibration": m.vibration,
            "pressure": m.pressure,
            "operating_hours": m.operating_hours,
            "previous_failures": m.previous_failures,
            "maintenance_interval_hours": m.maintenance_interval_hours,
            "last_maintenance": m.last_maintenance,
            "criticality": m.criticality,
            "units_per_hour": m.units_per_hour,
            "part_id": m.part_id,
            "part_qty_per_repair": m.part_qty_per_repair,
            "position": {"x": m.pos_x, "y": m.pos_y},
        }
        for m in rows
    ]


def fetch_dependencies(db: Session) -> list[dict[str, Any]]:
    rows = db.query(MachineDependencyModel).order_by(MachineDependencyModel.id).all()
    return [
        {
            "source": d.source_id,
            "target": d.target_id,
            "flow_label": d.flow_label,
            "buffer_hours": d.buffer_hours,
            "impact_factor": d.impact_factor,
        }
        for d in rows
    ]


def fetch_inventory(db: Session) -> list[dict[str, Any]]:
    rows = db.query(SparePartModel).order_by(SparePartModel.part_id).all()
    return [
        {
            "part_id": p.part_id,
            "name": p.name,
            "stock": p.stock,
            "safety_stock": p.safety_stock,
            "min_stock": p.min_stock,
            "lead_time_days": p.lead_time_days,
            "unit_cost": p.unit_cost,
            "supplier": p.supplier,
            "criticality": p.criticality,
        }
        for p in rows
    ]


def update_part_stock(
    db: Session,
    part_id: str,
    new_stock: int,
    reason: str = "Manual stock adjustment",
    reference_id: Optional[str] = None,
) -> dict[str, Any] | None:
    part = db.get(SparePartModel, part_id)
    if not part:
        return None
    prev_stock = part.stock
    bounded_stock = max(0, int(new_stock))
    part.stock = bounded_stock

    tx = InventoryTransactionModel(
        part_id=part_id,
        delta_qty=bounded_stock - prev_stock,
        previous_stock=prev_stock,
        new_stock=bounded_stock,
        reason=reason,
        reference_id=reference_id,
    )
    db.add(tx)
    db.commit()
    db.refresh(part)
    return {
        "part_id": part.part_id,
        "name": part.name,
        "stock": part.stock,
        "previous_stock": prev_stock,
        "safety_stock": part.safety_stock,
        "min_stock": part.min_stock,
        "lead_time_days": part.lead_time_days,
        "unit_cost": part.unit_cost,
        "supplier": part.supplier,
        "criticality": part.criticality,
    }


def fetch_inventory_transactions(db: Session, limit: int = 25) -> list[dict[str, Any]]:
    rows = (
        db.query(InventoryTransactionModel)
        .order_by(InventoryTransactionModel.id.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": t.id,
            "part_id": t.part_id,
            "delta_qty": t.delta_qty,
            "previous_stock": t.previous_stock,
            "new_stock": t.new_stock,
            "reason": t.reason,
            "reference_id": t.reference_id,
            "created_at": t.created_at.strftime("%Y-%m-%d %H:%M") if t.created_at else "",
        }
        for t in rows
    ]


def fetch_maintenance_records(db: Session, limit: int = 25) -> list[dict[str, Any]]:
    rows = (
        db.query(MaintenanceRecordModel)
        .order_by(MaintenanceRecordModel.id.desc())
        .limit(limit)
        .all()
    )
    machine_names = {m.machine_id: m.name for m in db.query(MachineModel).all()}
    return [
        {
            "event_id": r.event_id,
            "timestamp": r.timestamp_label,
            "machine_id": r.machine_id,
            "machine_name": machine_names.get(r.machine_id, r.machine_id),
            "event_type": r.event_type,
            "severity": r.severity,
            "description": r.description,
            "technician": r.technician,
            "status": r.status,
            "downtime_hours": r.downtime_hours,
        }
        for r in rows
    ]


def create_maintenance_record(
    db: Session,
    machine_id: str,
    event_type: str,
    severity: str,
    description: str,
    technician: str,
    status: str = "Completed",
    downtime_hours: float = 0.0,
) -> dict[str, Any] | None:
    machine = db.get(MachineModel, machine_id)
    if not machine:
        return None
    now = datetime.now(timezone.utc)
    count = db.query(MaintenanceRecordModel).count() + 1
    event_id = f"EVT-{400 + count}"
    ts_label = now.strftime("%Y-%m-%d %H:%M")

    rec = MaintenanceRecordModel(
        event_id=event_id,
        machine_id=machine_id,
        event_type=event_type,
        severity=severity,
        description=description,
        technician=technician,
        status=status,
        downtime_hours=downtime_hours,
        timestamp_label=ts_label,
    )
    db.add(rec)

    if status == "Completed":
        machine.last_maintenance = now.strftime("%Y-%m-%d")

    db.commit()
    db.refresh(rec)
    return {
        "event_id": rec.event_id,
        "timestamp": rec.timestamp_label,
        "machine_id": rec.machine_id,
        "machine_name": machine.name,
        "event_type": rec.event_type,
        "severity": rec.severity,
        "description": rec.description,
        "technician": rec.technician,
        "status": rec.status,
        "downtime_hours": rec.downtime_hours,
    }


def save_simulation_history(
    db: Session,
    simulation_type: str,
    machine_ids: str,
    downtime_hours: float,
    estimated_units_lost: int,
    shortage_qty: int,
    summary_note: str,
    estimated_cost_savings_usd: Optional[float] = None,
) -> int:
    row = SimulationHistoryModel(
        simulation_type=simulation_type,
        machine_ids=machine_ids,
        downtime_hours=downtime_hours,
        estimated_units_lost=estimated_units_lost,
        shortage_qty=shortage_qty,
        estimated_cost_savings_usd=estimated_cost_savings_usd,
        summary_note=summary_note,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row.id


def fetch_simulation_history(db: Session, limit: int = 20) -> list[dict[str, Any]]:
    rows = (
        db.query(SimulationHistoryModel)
        .order_by(SimulationHistoryModel.id.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": r.id,
            "simulation_type": r.simulation_type,
            "machine_ids": r.machine_ids,
            "downtime_hours": r.downtime_hours,
            "estimated_units_lost": r.estimated_units_lost,
            "shortage_qty": r.shortage_qty,
            "estimated_cost_savings_usd": r.estimated_cost_savings_usd,
            "summary_note": r.summary_note,
            "created_at": r.created_at.strftime("%Y-%m-%d %H:%M") if r.created_at else "",
        }
        for r in rows
    ]


def get_db_counts(db: Session) -> dict[str, int]:
    return {
        "machines": db.query(MachineModel).count(),
        "spare_parts": db.query(SparePartModel).count(),
        "dependencies": db.query(MachineDependencyModel).count(),
        "sensor_readings": db.query(SensorReadingModel).count(),
        "maintenance_records": db.query(MaintenanceRecordModel).count(),
        "inventory_transactions": db.query(InventoryTransactionModel).count(),
        "simulation_history": db.query(SimulationHistoryModel).count(),
    }
