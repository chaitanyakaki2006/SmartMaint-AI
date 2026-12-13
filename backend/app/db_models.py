"""SQLAlchemy ORM models for SmartMaint AI."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class SparePartModel(Base):
    __tablename__ = "spare_parts"

    part_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    stock: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    safety_stock: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    min_stock: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    lead_time_days: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    unit_cost: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    supplier: Mapped[str] = mapped_column(String(120), nullable=False)
    criticality: Mapped[str] = mapped_column(String(32), nullable=False, default="Medium")
    is_synthetic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)

    machines: Mapped[list["MachineModel"]] = relationship(back_populates="required_part")
    transactions: Mapped[list["InventoryTransactionModel"]] = relationship(
        back_populates="part", cascade="all, delete-orphan"
    )


class MachineModel(Base):
    __tablename__ = "machines"

    machine_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    line: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    stage: Mapped[str] = mapped_column(String(120), nullable=False)
    machine_type: Mapped[str] = mapped_column(String(32), nullable=False)
    temperature: Mapped[float] = mapped_column(Float, nullable=False)
    vibration: Mapped[float] = mapped_column(Float, nullable=False)
    pressure: Mapped[float] = mapped_column(Float, nullable=False, default=100.0)
    operating_hours: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    previous_failures: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    maintenance_interval_hours: Mapped[int] = mapped_column(Integer, nullable=False, default=500)
    last_maintenance: Mapped[str] = mapped_column(String(32), nullable=False)
    criticality: Mapped[int] = mapped_column(Integer, nullable=False, default=50)
    units_per_hour: Mapped[int] = mapped_column(Integer, nullable=False, default=20)
    part_id: Mapped[str] = mapped_column(ForeignKey("spare_parts.part_id"), nullable=False, index=True)
    part_qty_per_repair: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    pos_x: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    pos_y: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)

    required_part: Mapped["SparePartModel"] = relationship(back_populates="machines")
    sensor_readings: Mapped[list["SensorReadingModel"]] = relationship(
        back_populates="machine", cascade="all, delete-orphan"
    )
    maintenance_records: Mapped[list["MaintenanceRecordModel"]] = relationship(
        back_populates="machine", cascade="all, delete-orphan"
    )


class MachineDependencyModel(Base):
    __tablename__ = "machine_dependencies"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    source_id: Mapped[str] = mapped_column(ForeignKey("machines.machine_id"), nullable=False, index=True)
    target_id: Mapped[str] = mapped_column(ForeignKey("machines.machine_id"), nullable=False, index=True)
    flow_label: Mapped[str] = mapped_column(String(120), nullable=False)
    buffer_hours: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    impact_factor: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)

    __table_args__ = (Index("ix_dep_source_target", "source_id", "target_id", unique=True),)


class SensorReadingModel(Base):
    __tablename__ = "sensor_readings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    machine_id: Mapped[str] = mapped_column(ForeignKey("machines.machine_id"), nullable=False, index=True)
    temperature: Mapped[float] = mapped_column(Float, nullable=False)
    vibration: Mapped[float] = mapped_column(Float, nullable=False)
    pressure: Mapped[float] = mapped_column(Float, nullable=False, default=100.0)
    operating_hours: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    machine: Mapped["MachineModel"] = relationship(back_populates="sensor_readings")


class InventoryTransactionModel(Base):
    __tablename__ = "inventory_transactions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    part_id: Mapped[str] = mapped_column(ForeignKey("spare_parts.part_id"), nullable=False, index=True)
    delta_qty: Mapped[int] = mapped_column(Integer, nullable=False)
    previous_stock: Mapped[int] = mapped_column(Integer, nullable=False)
    new_stock: Mapped[int] = mapped_column(Integer, nullable=False)
    reason: Mapped[str] = mapped_column(String(160), nullable=False)
    reference_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True)

    part: Mapped["SparePartModel"] = relationship(back_populates="transactions")


class MaintenanceRecordModel(Base):
    __tablename__ = "maintenance_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    event_id: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    machine_id: Mapped[str] = mapped_column(ForeignKey("machines.machine_id"), nullable=False, index=True)
    event_type: Mapped[str] = mapped_column(String(64), nullable=False)
    severity: Mapped[str] = mapped_column(String(32), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    technician: Mapped[str] = mapped_column(String(80), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="Logged")
    downtime_hours: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    timestamp_label: Mapped[str] = mapped_column(String(32), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True)

    machine: Mapped["MachineModel"] = relationship(back_populates="maintenance_records")


class SimulationHistoryModel(Base):
    __tablename__ = "simulation_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    simulation_type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    machine_ids: Mapped[str] = mapped_column(String(120), nullable=False)
    downtime_hours: Mapped[float] = mapped_column(Float, nullable=False)
    estimated_units_lost: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    shortage_qty: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    estimated_cost_savings_usd: Mapped[float | None] = mapped_column(Float, nullable=True)
    summary_note: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True)
