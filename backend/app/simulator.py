"""What-if breakdown simulation engine with directed dependency propagation."""

from __future__ import annotations

from typing import Any, Optional

from app.data import dependencies as default_dependencies
from app.data import machines as default_machines
from app.graph import build_dependency_graph, get_downstream_impacts


def simulate_failure(
    machine: dict[str, Any],
    inventory: list[dict[str, Any]],
    failure_day: int,
    downtime_hours: float,
    stock_override: Optional[int] = None,
    machines_list: Optional[list[dict[str, Any]]] = None,
    edges_list: Optional[list[dict[str, Any]]] = None,
) -> dict[str, Any]:
    """Simulate a machine failure, downstream cascade, production loss, and spare-part gap."""
    all_machines = machines_list if machines_list is not None else default_machines
    all_edges = edges_list if edges_list is not None else default_dependencies

    part = next((p for p in inventory if p["part_id"] == machine["part_id"]), None)
    actual_stock = part["stock"] if part else 0
    effective_stock = actual_stock if stock_override is None else max(0, int(stock_override))
    required_qty = int(machine.get("part_qty_per_repair", 1))
    shortage_qty = max(0, required_qty - effective_stock)

    # Direct machine impact
    direct_units_lost = round(float(machine["units_per_hour"]) * float(downtime_hours))

    # Directed downstream cascade
    graph = build_dependency_graph(all_machines, all_edges)
    downstream_all = get_downstream_impacts(graph, machine["machine_id"], float(downtime_hours))
    downstream_disrupted = [d for d in downstream_all if d["effective_downtime_hours"] > 0]
    downstream_buffered = [d for d in downstream_all if d["effective_downtime_hours"] == 0]

    cascade_units_lost = sum(d["estimated_units_lost"] for d in downstream_disrupted)
    total_units_lost = direct_units_lost + cascade_units_lost

    # Before-vs-after 24-hour factory baseline comparison
    total_rated_u_per_hr = sum(float(m["units_per_hour"]) for m in all_machines)
    horizon_hours = max(24.0, float(downtime_hours))
    normal_expected_units = round(total_rated_u_per_hr * horizon_hours)
    simulated_expected_units = max(0, normal_expected_units - total_units_lost)
    throughput_retained_pct = (
        round((simulated_expected_units / normal_expected_units) * 100, 1)
        if normal_expected_units > 0
        else 0.0
    )

    # Stages disrupted
    disrupted_stages = [machine.get("stage", machine["line"])]
    for d in downstream_disrupted:
        stage_label = d.get("stage") or d.get("line")
        if stage_label and stage_label not in disrupted_stages:
            disrupted_stages.append(stage_label)

    # Priority score (transparent heuristic combining criticality, history, vibration, and cascade)
    cascade_bonus = len(downstream_disrupted) * 5
    shortage_bonus = 10 if shortage_qty > 0 else 0
    priority_score = min(
        100,
        round(
            machine["criticality"] * 0.45
            + machine["previous_failures"] * 7
            + machine["vibration"] * 2
            + cascade_bonus
            + shortage_bonus
        ),
    )

    part_name = part["name"] if part else machine["part_id"]
    lead_time_days = part["lead_time_days"] if part else 7
    safety_stock = part["safety_stock"] if part else 0

    if shortage_qty > 0:
        inventory_status = "Shortage"
        procurement_urgency = "Immediate Expedite"
    elif effective_stock - required_qty < safety_stock:
        inventory_status = "Below Safety Stock After Repair"
        procurement_urgency = "Reorder Soon"
    else:
        inventory_status = "Available"
        procurement_urgency = "Nominal"

    recommended_actions = [
        f"Schedule diagnostic inspection of {machine['machine_id']} ({machine['name']}) before day {failure_day}.",
        (
            f"Expedite {shortage_qty} unit(s) of {part_name} ({machine['part_id']}); supplier lead time is {lead_time_days} days."
            if shortage_qty > 0
            else f"Reserve {required_qty} unit(s) of {part_name} ({machine['part_id']}) from current stock ({effective_stock} available)."
        ),
    ]
    if downstream_disrupted:
        affected_ids = ", ".join(d["machine_id"] for d in downstream_disrupted)
        recommended_actions.append(
            f"Stage WIP buffers before {affected_ids} to absorb {downtime_hours:g}h upstream stoppage."
        )
    else:
        recommended_actions.append(
            "No downstream machines are disrupted beyond existing WIP buffers; isolate repair to local station."
        )

    return {
        "scenario": {
            "machine_id": machine["machine_id"],
            "failure_day": failure_day,
            "downtime_hours": downtime_hours,
            "stock_override": stock_override,
        },
        "machine": machine["name"],
        "directly_affected_machine": {
            "machine_id": machine["machine_id"],
            "name": machine["name"],
            "line": machine["line"],
            "stage": machine.get("stage", machine["line"]),
            "effective_downtime_hours": round(float(downtime_hours), 2),
            "estimated_units_lost": direct_units_lost,
        },
        "downstream_affected_machines": downstream_disrupted,
        "downstream_buffered_machines": downstream_buffered,
        "disrupted_stages": disrupted_stages,
        "estimated_production_units_lost": total_units_lost,
        "direct_units_lost": direct_units_lost,
        "cascade_units_lost": cascade_units_lost,
        "normal_vs_simulated": {
            "comparison_window_hours": round(horizon_hours, 1),
            "normal_output_units": normal_expected_units,
            "simulated_output_units": simulated_expected_units,
            "units_lost": total_units_lost,
            "throughput_retained_pct": throughput_retained_pct,
            "normal_active_machines": len(all_machines),
            "simulated_disrupted_machines": 1 + len(downstream_disrupted),
        },
        "spare_parts_required": {
            "part_id": machine["part_id"],
            "part_name": part_name,
            "required_qty": required_qty,
            "available_stock": effective_stock,
            "actual_inventory_stock": actual_stock,
            "shortage_qty": shortage_qty,
            "safety_stock": safety_stock,
            "lead_time_days": lead_time_days,
            "inventory_status": inventory_status,
            "procurement_urgency": procurement_urgency,
        },
        "required_spare_part": part_name,
        "available_stock": effective_stock,
        "inventory_status": inventory_status,
        "estimated_recovery_note": (
            f"Simulated {downtime_hours:g}h downtime starting day {failure_day} affects "
            f"{1 + len(downstream_disrupted)} of {len(all_machines)} machines. "
            "Actual recovery depends on fault isolation and spare-part readiness."
        ),
        "priority_score": priority_score,
        "recommended_actions": recommended_actions,
        "assumptions": [
            "Synthetic demonstration data; not an operational safety system",
            f"Requires {required_qty} unit(s) of {machine['part_id']} per repair",
            "Downstream cascade activates only when upstream downtime exceeds cumulative WIP buffer hours",
            "Production loss is calculated from rated units/hour over the simulated horizon",
        ],
    }
