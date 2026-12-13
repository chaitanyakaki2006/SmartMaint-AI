"""Idempotent database seeder for SmartMaint AI synthetic demonstration data."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.data import dependencies, inventory, machines, maintenance_events
from app.database import Base, SessionLocal, engine
from app.db_models import (
    InventoryTransactionModel,
    MachineDependencyModel,
    MachineModel,
    MaintenanceRecordModel,
    SensorReadingModel,
    SparePartModel,
)


def seed_database(db: Session) -> dict[str, int]:
    """Seed MySQL/SQLite tables idempotently without creating duplicate records."""
    inserted = {
        "spare_parts": 0,
        "machines": 0,
        "dependencies": 0,
        "sensor_readings": 0,
        "maintenance_records": 0,
        "inventory_transactions": 0,
    }

    # 1. Spare Parts
    for part in inventory:
        existing = db.get(SparePartModel, part["part_id"])
        if not existing:
            db.add(
                SparePartModel(
                    part_id=part["part_id"],
                    name=part["name"],
                    stock=part["stock"],
                    safety_stock=part["safety_stock"],
                    min_stock=part["min_stock"],
                    lead_time_days=part["lead_time_days"],
                    unit_cost=part["unit_cost"],
                    supplier=part["supplier"],
                    criticality=part["criticality"],
                    is_synthetic=True,
                )
            )
            inserted["spare_parts"] += 1
    db.flush()

    # 2. Machines
    for m in machines:
        existing = db.get(MachineModel, m["machine_id"])
        if not existing:
            db.add(
                MachineModel(
                    machine_id=m["machine_id"],
                    name=m["name"],
                    line=m["line"],
                    stage=m["stage"],
                    machine_type=m["machine_type"],
                    temperature=m["temperature"],
                    vibration=m["vibration"],
                    pressure=m["pressure"],
                    operating_hours=m["operating_hours"],
                    previous_failures=m["previous_failures"],
                    maintenance_interval_hours=m["maintenance_interval_hours"],
                    last_maintenance=m["last_maintenance"],
                    criticality=m["criticality"],
                    units_per_hour=m["units_per_hour"],
                    part_id=m["part_id"],
                    part_qty_per_repair=m["part_qty_per_repair"],
                    pos_x=m["position"]["x"],
                    pos_y=m["position"]["y"],
                    is_synthetic=True,
                )
            )
            inserted["machines"] += 1
    db.flush()

    # 3. Directed Dependencies
    for edge in dependencies:
        exists = (
            db.query(MachineDependencyModel)
            .filter_by(source_id=edge["source"], target_id=edge["target"])
            .first()
        )
        if not exists:
            db.add(
                MachineDependencyModel(
                    source_id=edge["source"],
                    target_id=edge["target"],
                    flow_label=edge["flow_label"],
                    buffer_hours=edge["buffer_hours"],
                    impact_factor=edge["impact_factor"],
                )
            )
            inserted["dependencies"] += 1

    # 4. Initial Sensor Readings (one baseline snapshot per machine if empty)
    if db.query(SensorReadingModel).count() == 0:
        for m in machines:
            db.add(
                SensorReadingModel(
                    machine_id=m["machine_id"],
                    temperature=m["temperature"],
                    vibration=m["vibration"],
                    pressure=m["pressure"],
                    operating_hours=m["operating_hours"],
                    is_synthetic=True,
                )
            )
            inserted["sensor_readings"] += 1

    # 5. Maintenance Records
    for evt in maintenance_events:
        exists = db.query(MaintenanceRecordModel).filter_by(event_id=evt["event_id"]).first()
        if not exists:
            db.add(
                MaintenanceRecordModel(
                    event_id=evt["event_id"],
                    machine_id=evt["machine_id"],
                    event_type=evt["event_type"],
                    severity=evt["severity"],
                    description=evt["description"],
                    technician=evt["technician"],
                    status="Completed" if "Service" in evt["event_type"] or "Inspection" in evt["event_type"] else "Logged",
                    downtime_hours=0.0,
                    timestamp_label=evt["timestamp"],
                )
            )
            inserted["maintenance_records"] += 1

    # 6. Initial Inventory Audit Entry if empty
    if db.query(InventoryTransactionModel).count() == 0:
        for part in inventory:
            db.add(
                InventoryTransactionModel(
                    part_id=part["part_id"],
                    delta_qty=part["stock"],
                    previous_stock=0,
                    new_stock=part["stock"],
                    reason="Initial synthetic seed",
                    reference_id="SEED-001",
                )
            )
            inserted["inventory_transactions"] += 1

    db.commit()
    return inserted


def main():
    """CLI entrypoint: python -m app.seed"""
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        counts = seed_database(db)
    print(f"SmartMaint AI database seeded successfully (synthetic demo data): {counts}")


if __name__ == "__main__":
    main()
