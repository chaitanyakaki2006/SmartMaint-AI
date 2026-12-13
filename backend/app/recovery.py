"""Intelligent Recovery Recommendation Engine."""

from __future__ import annotations

from typing import Any, Optional

from app.data import inventory, machines
from app.maintenance import compute_maintenance_schedule
from app.simulator import simulate_failure


def generate_recovery_plan(
    failure_model,
    target_machine_id: Optional[str] = None,
    downtime_hours: float = 8.0,
) -> dict[str, Any]:
    """Generate ranked recovery & mitigation recommendations grounded in live plant state."""
    schedule_data = compute_maintenance_schedule(failure_model)
    schedule = schedule_data["schedule"]

    focus_id = target_machine_id or schedule[0]["machine_id"]
    focus_machine = next((m for m in machines if m["machine_id"] == focus_id), machines[0])
    focus_sim = simulate_failure(focus_machine, inventory, failure_day=1, downtime_hours=downtime_hours)
    focus_task = next((s for s in schedule if s["machine_id"] == focus_machine["machine_id"]), schedule[0])

    recommendations: list[dict[str, Any]] = []

    # 1. Prioritize maintenance for highest-impact / focus machine
    recommendations.append(
        {
            "rank": 1,
            "category": "Prioritize Maintenance",
            "action_title": f"Dispatch {focus_task['assigned_technician']} to {focus_machine['machine_id']} ({focus_machine['name']})",
            "target_machine_id": focus_machine["machine_id"],
            "priority_level": focus_task["priority_tier"],
            "why_selected": (
                f"{focus_machine['machine_id']} carries a {round(focus_task['failure_probability'] * 100)}% model failure risk, "
                f"criticality {focus_machine['criticality']}/100, and priority score {focus_task['priority_score']}/100."
            ),
            "expected_impact": (
                f"Prevents up to {focus_sim['estimated_production_units_lost']} lost units across "
                f"{1 + len(focus_sim['downstream_affected_machines'])} machine(s) during a {downtime_hours:g}h outage."
            ),
            "estimated_downtime_reduction_hours": round(downtime_hours * 0.65, 1),
        }
    )

    # 2. Spare-parts replacement / reallocation / expedite
    part_req = focus_sim["spare_parts_required"]
    if part_req["shortage_qty"] > 0:
        recommendations.append(
            {
                "rank": 2,
                "category": "Spare-Parts Expedite",
                "action_title": f"Expedite {part_req['shortage_qty']} unit(s) of {part_req['part_id']} ({part_req['part_name']})",
                "target_machine_id": focus_machine["machine_id"],
                "priority_level": "Immediate",
                "why_selected": (
                    f"Repair requires {part_req['required_qty']} unit(s), while only {part_req['available_stock']} "
                    f"are on hand (lead time: {part_req['lead_time_days']} days)."
                ),
                "expected_impact": "Eliminates multi-day procurement wait and restores repair readiness.",
                "estimated_downtime_reduction_hours": float(part_req["lead_time_days"] * 8),
            }
        )
    else:
        recommendations.append(
            {
                "rank": 2,
                "category": "Replace Critical Component",
                "action_title": f"Pre-stage {part_req['required_qty']}x {part_req['part_id']} ({part_req['part_name']}) at {focus_machine['line']}",
                "target_machine_id": focus_machine["machine_id"],
                "priority_level": "High" if part_req["available_stock"] - part_req["required_qty"] < part_req["safety_stock"] else "Scheduled",
                "why_selected": (
                    f"{part_req['available_stock']} unit(s) are available in inventory; staging parts ahead of repair "
                    f"avoids technician idle time (post-repair stock will be {part_req['available_stock'] - part_req['required_qty']})."
                ),
                "expected_impact": "Cuts mean-time-to-repair (MTTR) by ~1.5 hours and triggers safety-stock replenishment.",
                "estimated_downtime_reduction_hours": 1.5,
            }
        )

    # 3. Restore / protect downstream dependencies
    if focus_sim["downstream_affected_machines"]:
        downstream_ids = ", ".join(d["machine_id"] for d in focus_sim["downstream_affected_machines"])
        recommendations.append(
            {
                "rank": 3,
                "category": "Restore Dependencies",
                "action_title": f"Build WIP buffer & stage recovery sequence for {downstream_ids}",
                "target_machine_id": focus_sim["downstream_affected_machines"][0]["machine_id"],
                "priority_level": "High",
                "why_selected": (
                    f"A {downtime_hours:g}h stop on {focus_machine['machine_id']} exceeds WIP buffers and causes "
                    f"{focus_sim['cascade_units_lost']} cascade units lost on {downstream_ids}."
                ),
                "expected_impact": "Decouples downstream stages during repair and accelerates line restart.",
                "estimated_downtime_reduction_hours": round(
                    sum(d["effective_downtime_hours"] for d in focus_sim["downstream_affected_machines"]) * 0.4,
                    1,
                ),
            }
        )
    else:
        recommendations.append(
            {
                "rank": 3,
                "category": "Restore Dependencies",
                "action_title": f"Maintain local isolation around {focus_machine['machine_id']}",
                "target_machine_id": focus_machine["machine_id"],
                "priority_level": "Monitor",
                "why_selected": "Existing WIP buffers absorb this outage without starving downstream stations.",
                "expected_impact": "Keeps upstream and downstream stages running at nominal throughput.",
                "estimated_downtime_reduction_hours": 0.5,
            }
        )

    # 4. Preventive maintenance for next highest-risk asset
    secondary = next((s for s in schedule if s["machine_id"] != focus_machine["machine_id"]), None)
    if secondary:
        recommendations.append(
            {
                "rank": 4,
                "category": "Preventive Maintenance",
                "action_title": f"Schedule preventive service for {secondary['machine_id']} ({secondary['name']})",
                "target_machine_id": secondary["machine_id"],
                "priority_level": secondary["priority_tier"],
                "why_selected": (
                    f"Secondary risk asset ({round(secondary['failure_probability'] * 100)}% model risk, "
                    f"priority {secondary['priority_score']}/100) could compound plant downtime if left unaddressed."
                ),
                "expected_impact": "Prevents concurrent multi-machine breakdown across Line A and Line B.",
                "estimated_downtime_reduction_hours": 4.0,
            }
        )

    return {
        "focus_machine_id": focus_machine["machine_id"],
        "focus_machine_name": focus_machine["name"],
        "simulated_downtime_hours": downtime_hours,
        "recommendations": recommendations,
        "note": "Recommendations are ranked dynamically from live failure probabilities, dependency graph buffers, and inventory levels.",
    }
