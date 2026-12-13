"""Synthetic manufacturing data and deterministic training data generator.

All data in this module is synthetic demonstration data generated with fixed
random seeds and transparent rules. Not industrially validated.
"""

from __future__ import annotations

import numpy as np

# Machine master list across two interconnected production lines
machines = [
    {
        "machine_id": "M-101",
        "name": "CNC Cutting Unit",
        "line": "Line A",
        "stage": "Stage 1 · Raw Machining",
        "machine_type": "cnc",
        "temperature": 68.0,
        "vibration": 2.1,
        "pressure": 102.0,
        "operating_hours": 420,
        "previous_failures": 0,
        "maintenance_interval_hours": 500,
        "last_maintenance": "2026-11-28",
        "criticality": 70,
        "units_per_hour": 24,
        "part_id": "BRG-01",
        "part_qty_per_repair": 2,
        "position": {"x": 140, "y": 135},
    },
    {
        "machine_id": "M-102",
        "name": "Hydraulic Press",
        "line": "Line A",
        "stage": "Stage 2 · Forming & Stamping",
        "machine_type": "press",
        "temperature": 82.0,
        "vibration": 4.8,
        "pressure": 185.0,
        "operating_hours": 710,
        "previous_failures": 2,
        "maintenance_interval_hours": 450,
        "last_maintenance": "2026-11-10",
        "criticality": 90,
        "units_per_hour": 32,
        "part_id": "PMP-02",
        "part_qty_per_repair": 1,
        "position": {"x": 450, "y": 135},
    },
    {
        "machine_id": "M-103",
        "name": "Assembly Robot",
        "line": "Line B",
        "stage": "Stage 3 · Precision Assembly",
        "machine_type": "robot",
        "temperature": 91.0,
        "vibration": 7.2,
        "pressure": 118.0,
        "operating_hours": 930,
        "previous_failures": 4,
        "maintenance_interval_hours": 400,
        "last_maintenance": "2026-10-19",
        "criticality": 98,
        "units_per_hour": 40,
        "part_id": "SNS-03",
        "part_qty_per_repair": 2,
        "position": {"x": 450, "y": 335},
    },
    {
        "machine_id": "M-104",
        "name": "Conveyor Motor",
        "line": "Line B",
        "stage": "Stage 4 · Packaging & Dispatch",
        "machine_type": "conveyor",
        "temperature": 74.0,
        "vibration": 3.5,
        "pressure": 95.0,
        "operating_hours": 600,
        "previous_failures": 1,
        "maintenance_interval_hours": 600,
        "last_maintenance": "2026-11-22",
        "criticality": 75,
        "units_per_hour": 18,
        "part_id": "MTR-04",
        "part_qty_per_repair": 1,
        "position": {"x": 760, "y": 335},
    },
]

# Explicit directed production dependency graph:
# M-101 -> M-102 (Line A) -> M-103 -> M-104 (Line B)
# Each edge defines downstream material flow, WIP buffer hours, and coupling factor.
dependencies = [
    {
        "source": "M-101",
        "target": "M-102",
        "flow_label": "Machined Blanks Feed",
        "buffer_hours": 1.5,
        "impact_factor": 0.85,
    },
    {
        "source": "M-102",
        "target": "M-103",
        "flow_label": "Stamped Chassis Transfer",
        "buffer_hours": 2.0,
        "impact_factor": 0.75,
    },
    {
        "source": "M-103",
        "target": "M-104",
        "flow_label": "Assembled Unit Dispatch",
        "buffer_hours": 0.5,
        "impact_factor": 0.95,
    },
]

inventory = [
    {
        "part_id": "BRG-01",
        "name": "Industrial Bearing",
        "stock": 14,
        "safety_stock": 8,
        "min_stock": 6,
        "lead_time_days": 5,
        "unit_cost": 18,
        "supplier": "Precision Motion Corp",
        "criticality": "Medium",
    },
    {
        "part_id": "PMP-02",
        "name": "Hydraulic Pump Seal",
        "stock": 3,
        "safety_stock": 6,
        "min_stock": 4,
        "lead_time_days": 10,
        "unit_cost": 75,
        "supplier": "FluidTech Industrial",
        "criticality": "High",
    },
    {
        "part_id": "SNS-03",
        "name": "Proximity Sensor",
        "stock": 2,
        "safety_stock": 5,
        "min_stock": 4,
        "lead_time_days": 12,
        "unit_cost": 42,
        "supplier": "OptiSense Automation",
        "criticality": "Critical",
    },
    {
        "part_id": "MTR-04",
        "name": "Motor Coupling",
        "stock": 11,
        "safety_stock": 4,
        "min_stock": 3,
        "lead_time_days": 7,
        "unit_cost": 29,
        "supplier": "DriveLine Systems",
        "criticality": "Medium",
    },
]

maintenance_events = [
    {
        "event_id": "EVT-401",
        "timestamp": "2026-12-14 00:45",
        "machine_id": "M-103",
        "machine_name": "Assembly Robot",
        "event_type": "Sensor Anomaly",
        "severity": "Critical",
        "description": "Vibration spiked to 7.2 mm/s and temperature reached 91°C during high-cycle assembly.",
        "technician": "A. Sharma",
    },
    {
        "event_id": "EVT-402",
        "timestamp": "2026-12-13 19:20",
        "machine_id": "M-102",
        "machine_name": "Hydraulic Press",
        "event_type": "Inventory Alert",
        "severity": "Warning",
        "description": "Hydraulic Pump Seal (PMP-02) stock fell to 3 units, below safety stock of 6.",
        "technician": "System Monitor",
    },
    {
        "event_id": "EVT-403",
        "timestamp": "2026-12-13 14:10",
        "machine_id": "M-104",
        "machine_name": "Conveyor Motor",
        "event_type": "Routine Inspection",
        "severity": "Info",
        "description": "Belt tension and motor coupling alignment verified within nominal range.",
        "technician": "R. Patel",
    },
    {
        "event_id": "EVT-404",
        "timestamp": "2026-12-12 09:30",
        "machine_id": "M-101",
        "machine_name": "CNC Cutting Unit",
        "event_type": "Preventive Service",
        "severity": "Info",
        "description": "Spindle lubrication and coolant filter replacement completed.",
        "technician": "K. Verma",
    },
]


def make_training_data(n: int = 1200, seed: int = 7):
    """Generate deterministic synthetic sensor features and binary failure labels."""
    rng = np.random.default_rng(seed)
    temp = rng.normal(75, 12, n).clip(40, 115)
    vib = rng.normal(4, 2, n).clip(0.2, 12)
    hours = rng.integers(50, 1200, n)
    prev = rng.integers(0, 6, n)
    # Synthetic labels: transparent logistic rule with noise, not real-world validated labels.
    score = (temp - 70) * 0.025 + (vib - 3) * 0.22 + (hours - 500) * 0.00035 + prev * 0.35
    probability = 1 / (1 + np.exp(-score))
    failure = rng.binomial(1, probability)
    return np.column_stack([temp, vib, hours, prev]), failure


def make_consumption_history(days: int = 60, seed: int = 19) -> dict[str, list[dict]]:
    """Generate deterministic synthetic daily spare-part consumption history."""
    rng = np.random.default_rng(seed)
    base_rates = {
        "BRG-01": 0.42,
        "PMP-02": 0.55,
        "SNS-03": 0.68,
        "MTR-04": 0.35,
    }
    history: dict[str, list[dict]] = {}
    for part in inventory:
        pid = part["part_id"]
        lam = base_rates.get(pid, 0.4)
        rows = []
        for day_idx in range(1, days + 1):
            # Mild weekly maintenance cycle + Poisson demand
            cycle_boost = 0.25 if day_idx % 7 == 0 else 0.0
            qty = int(rng.poisson(lam + cycle_boost))
            rows.append({"day": day_idx, "label": f"D-{days - day_idx + 1}", "consumed": qty})
        history[pid] = rows
    return history


def make_sensor_history(days: int = 14, seed: int = 23) -> list[dict]:
    """Generate deterministic 14-day synthetic sensor trend series for analytics."""
    rng = np.random.default_rng(seed)
    series = []
    for offset in range(days):
        day_label = f"Day {offset + 1}"
        entry: dict[str, float | str] = {"day": day_label}
        for m in machines:
            mid = m["machine_id"]
            # Gradual upward drift toward current reading + bounded noise
            drift = (offset / max(1, days - 1)) * 4.5
            temp_val = round(float(m["temperature"] - 4.5 + drift + rng.normal(0, 1.1)), 1)
            vib_val = round(max(0.4, float(m["vibration"] - 0.6 + (drift * 0.14) + rng.normal(0, 0.25))), 2)
            entry[f"{mid}_temp"] = temp_val
            entry[f"{mid}_vib"] = vib_val
        series.append(entry)
    return series

