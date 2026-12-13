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


def simulate_multi_machine_failure(
    failures: list[dict[str, Any]],
    inventory: list[dict[str, Any]],
    stock_overrides: Optional[dict[str, int]] = None,
    machines_list: Optional[list[dict[str, Any]]] = None,
    edges_list: Optional[list[dict[str, Any]]] = None,
) -> dict[str, Any]:
    """Simulate one or more simultaneous/staggered machine failures with combined cascade."""
    all_machines = machines_list if machines_list is not None else default_machines
    all_edges = edges_list if edges_list is not None else default_dependencies
    graph = build_dependency_graph(all_machines, all_edges)

    direct_by_id: dict[str, float] = {}
    for item in failures:
        mid = item["machine_id"]
        dt = float(item["downtime_hours"])
        direct_by_id[mid] = max(direct_by_id.get(mid, 0.0), dt)

    # Combined effective downtime per machine = max(direct downtime, max incoming cascade)
    effective_by_id: dict[str, float] = dict(direct_by_id)
    for src_id, dt in direct_by_id.items():
        for impact in get_downstream_impacts(graph, src_id, dt):
            nid = impact["machine_id"]
            if impact["effective_downtime_hours"] > effective_by_id.get(nid, 0.0):
                effective_by_id[nid] = impact["effective_downtime_hours"]

    disrupted_machines = []
    disrupted_stages = []
    direct_units_lost = 0
    cascade_units_lost = 0

    for m in all_machines:
        mid = m["machine_id"]
        eff_dt = round(effective_by_id.get(mid, 0.0), 2)
        if eff_dt <= 0:
            continue
        is_direct = mid in direct_by_id
        units_lost = round(eff_dt * float(m["units_per_hour"]))
        if is_direct:
            direct_units_lost += units_lost
        else:
            cascade_units_lost += units_lost

        stage = m.get("stage", m["line"])
        if stage not in disrupted_stages:
            disrupted_stages.append(stage)

        disrupted_machines.append(
            {
                "machine_id": mid,
                "name": m["name"],
                "line": m["line"],
                "stage": stage,
                "impact_type": "Direct Failure" if is_direct else "Downstream Cascade",
                "effective_downtime_hours": eff_dt,
                "estimated_units_lost": units_lost,
            }
        )

    # Aggregate spare-parts requirements across all directly failed machines
    parts_needed: dict[str, int] = {}
    for mid in direct_by_id:
        m = next((x for x in all_machines if x["machine_id"] == mid), None)
        if m:
            pid = m["part_id"]
            parts_needed[pid] = parts_needed.get(pid, 0) + int(m.get("part_qty_per_repair", 1))

    spare_parts_summary = []
    total_shortage = 0
    max_lead_time_if_short = 0
    for pid, req_qty in parts_needed.items():
        part = next((p for p in inventory if p["part_id"] == pid), None)
        actual_stock = int(part["stock"]) if part else 0
        avail = (
            max(0, int(stock_overrides[pid]))
            if stock_overrides and pid in stock_overrides
            else actual_stock
        )
        shortage = max(0, req_qty - avail)
        total_shortage += shortage
        if shortage > 0 and part:
            max_lead_time_if_short = max(max_lead_time_if_short, int(part["lead_time_days"]))
        spare_parts_summary.append(
            {
                "part_id": pid,
                "part_name": part["name"] if part else pid,
                "required_qty": req_qty,
                "available_stock": avail,
                "shortage_qty": shortage,
            }
        )

    total_units_lost = direct_units_lost + cascade_units_lost
    max_direct_dt = max(direct_by_id.values()) if direct_by_id else 0.0
    est_recovery_hours = round(max_direct_dt + (max_lead_time_if_short * 24.0 if total_shortage > 0 else 0.0), 1)

    recommended_actions = [
        f"Deploy parallel maintenance crews to {', '.join(sorted(direct_by_id.keys()))}."
    ]
    if total_shortage > 0:
        short_names = ", ".join(p["part_id"] for p in spare_parts_summary if p["shortage_qty"] > 0)
        recommended_actions.append(f"Expedite emergency procurement for {short_names} to avoid extended wait.")
    else:
        recommended_actions.append("Reserve required spare parts from current warehouse stock immediately.")

    if cascade_units_lost > 0:
        recommended_actions.append("Isolate downstream stations and buffer WIP to contain line-wide propagation.")

    return {
        "failed_machine_ids": sorted(direct_by_id.keys()),
        "disrupted_machines": disrupted_machines,
        "downstream_affected_count": sum(1 for d in disrupted_machines if d["impact_type"] == "Downstream Cascade"),
        "disrupted_stages": disrupted_stages,
        "direct_units_lost": direct_units_lost,
        "cascade_units_lost": cascade_units_lost,
        "total_units_lost": total_units_lost,
        "max_direct_downtime_hours": round(max_direct_dt, 2),
        "estimated_recovery_hours": est_recovery_hours,
        "spare_parts_summary": spare_parts_summary,
        "total_part_shortage": total_shortage,
        "recommended_actions": recommended_actions,
    }


def compare_preventive_vs_reactive(
    machine: dict[str, Any],
    inventory: list[dict[str, Any]],
    reactive_downtime_hours: float = 8.0,
) -> dict[str, Any]:
    """Compare planned Preventive Maintenance vs. unplanned Reactive Breakdown."""
    unit_margin_usd = 25.0
    labor_rate_usd = 120.0

    # Reactive scenario uses full breakdown simulator
    reactive_sim = simulate_failure(
        machine=machine,
        inventory=inventory,
        failure_day=1,
        downtime_hours=reactive_downtime_hours,
    )
    part = next((p for p in inventory if p["part_id"] == machine["part_id"]), None)
    unit_cost = float(part["unit_cost"]) if part else 40.0
    req_qty = int(machine.get("part_qty_per_repair", 1))
    shortage = reactive_sim["spare_parts_required"]["shortage_qty"]

    reactive_parts_cost = round(req_qty * unit_cost + (shortage * unit_cost * 0.5), 2)
    reactive_labor_cost = round(reactive_downtime_hours * labor_rate_usd * 1.6, 2)
    reactive_prod_loss_cost = round(reactive_sim["estimated_production_units_lost"] * unit_margin_usd, 2)
    reactive_total_cost = round(reactive_parts_cost + reactive_labor_cost + reactive_prod_loss_cost, 2)

    # Preventive scenario: scheduled off-peak inspection/service (35% of reactive duration, no cascade)
    preventive_downtime = round(max(1.5, reactive_downtime_hours * 0.35), 2)
    # Planned maintenance assumes partial production loss at 25% of direct rated rate (off-shift scheduling)
    preventive_units_lost = round(float(machine["units_per_hour"]) * preventive_downtime * 0.25)
    preventive_parts_qty = max(1, req_qty - 1) if req_qty > 1 else 1
    preventive_parts_cost = round(preventive_parts_qty * unit_cost, 2)
    preventive_labor_cost = round(preventive_downtime * labor_rate_usd, 2)
    preventive_prod_loss_cost = round(preventive_units_lost * unit_margin_usd, 2)
    preventive_total_cost = round(preventive_parts_cost + preventive_labor_cost + preventive_prod_loss_cost, 2)

    estimated_savings = round(reactive_total_cost - preventive_total_cost, 2)
    downtime_saved = round(reactive_downtime_hours - preventive_downtime, 2)
    units_saved = max(0, reactive_sim["estimated_production_units_lost"] - preventive_units_lost)

    return {
        "machine_id": machine["machine_id"],
        "machine_name": machine["name"],
        "line": machine["line"],
        "preventive": {
            "planned_downtime_hours": preventive_downtime,
            "downstream_disrupted_count": 0,
            "estimated_units_lost": preventive_units_lost,
            "spare_parts_used": preventive_parts_qty,
            "parts_cost_usd": preventive_parts_cost,
            "labor_cost_usd": preventive_labor_cost,
            "production_loss_cost_usd": preventive_prod_loss_cost,
            "estimated_total_cost_usd": preventive_total_cost,
        },
        "reactive": {
            "emergency_downtime_hours": round(reactive_downtime_hours, 2),
            "downstream_disrupted_count": len(reactive_sim["downstream_affected_machines"]),
            "estimated_units_lost": reactive_sim["estimated_production_units_lost"],
            "spare_parts_used": req_qty,
            "parts_shortage": shortage,
            "parts_cost_usd": reactive_parts_cost,
            "labor_cost_usd": reactive_labor_cost,
            "production_loss_cost_usd": reactive_prod_loss_cost,
            "estimated_total_cost_usd": reactive_total_cost,
        },
        "comparison": {
            "estimated_cost_savings_usd": estimated_savings,
            "downtime_saved_hours": downtime_saved,
            "production_units_saved": units_saved,
            "cost_reduction_pct": round((estimated_savings / reactive_total_cost) * 100, 1)
            if reactive_total_cost > 0
            else 0.0,
        },
        "assumptions": [
            "Simulated cost comparison using synthetic unit margin ($25/unit) and standard labor rate ($120/hr).",
            "Reactive emergency labor uses a 1.6x overtime/callout multiplier and 50% expedite surcharge on part shortages.",
            "Preventive maintenance is scheduled off-peak (35% of reactive duration, 25% direct output impact, zero downstream cascade).",
            "Estimated savings are illustrative simulation outputs, not audited financial actuals.",
        ],
    }
