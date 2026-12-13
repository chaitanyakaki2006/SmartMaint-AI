"""Guided Hackathon Demonstration Mode backed by live Phase 1-3 calculations."""

from __future__ import annotations

from typing import Any

from app.data import inventory, machines
from app.recovery import generate_recovery_plan
from app.simulator import compare_preventive_vs_reactive, simulate_failure


def get_guided_demo_flow(failure_model, enrich_fn) -> dict[str, Any]:
    """Build the 9-step judge demonstration flow using M-103 Assembly Robot."""
    enriched_machines = enrich_fn()
    m103 = next((m for m in enriched_machines if m["machine_id"] == "M-103"), enriched_machines[0])
    m103_raw = next((m for m in machines if m["machine_id"] == "M-103"), machines[0])

    sim_8h = simulate_failure(m103_raw, inventory, failure_day=1, downtime_hours=8.0)
    strategy = compare_preventive_vs_reactive(m103_raw, inventory, reactive_downtime_hours=8.0)
    recovery = generate_recovery_plan(failure_model, target_machine_id="M-103", downtime_hours=8.0)

    total_rated_hr = sum(m["units_per_hour"] for m in enriched_machines)
    downstream_ids = [d["machine_id"] for d in sim_8h["downstream_affected_machines"]]
    part_info = sim_8h["spare_parts_required"]

    steps = [
        {
            "step": 1,
            "title": "Normal Factory Operation",
            "phase_tag": "Baseline Twin",
            "visual_state": "normal",
            "highlighted_machines": ["M-101", "M-102", "M-103", "M-104"],
            "narrative": (
                f"Both Line A (M-101, M-102) and Line B (M-103, M-104) are operating normally at "
                f"{total_rated_hr} units/hr combined rated throughput."
            ),
            "metrics": [
                {"label": "Active Machines", "value": "4 / 4"},
                {"label": "Rated Throughput", "value": f"{total_rated_hr} u/hr"},
                {"label": "WIP Buffers", "value": "Nominal"},
            ],
        },
        {
            "step": 2,
            "title": "Elevated Failure Risk Detected on M-103",
            "phase_tag": "ML Prediction",
            "visual_state": "warning",
            "highlighted_machines": ["M-103"],
            "narrative": (
                f"Random Forest sensor model flags M-103 ({m103['name']}) at "
                f"{round(m103['failure_risk'] * 100)}% failure risk ({m103['temperature']}°C, "
                f"{m103['vibration']} mm/s, {m103['previous_failures']} prior breakdowns)."
            ),
            "metrics": [
                {"label": "M-103 Risk Score", "value": f"{round(m103['failure_risk'] * 100)}%"},
                {"label": "Temperature", "value": f"{m103['temperature']} °C"},
                {"label": "Vibration", "value": f"{m103['vibration']} mm/s"},
            ],
        },
        {
            "step": 3,
            "title": "Trigger 8-Hour Failure Scenario",
            "phase_tag": "What-If Trigger",
            "visual_state": "failure",
            "highlighted_machines": ["M-103"],
            "narrative": (
                "We simulate an unplanned 8-hour breakdown of M-103 on Day 1. "
                "Line B Stage 3 (Precision Assembly) halts immediately."
            ),
            "metrics": [
                {"label": "Failed Asset", "value": "M-103"},
                {"label": "Outage Duration", "value": "8.0 hrs"},
                {"label": "Direct Loss", "value": f"{sim_8h['direct_units_lost']} units"},
            ],
        },
        {
            "step": 4,
            "title": "Animate Downstream Propagation",
            "phase_tag": "Dependency Graph",
            "visual_state": "cascade",
            "highlighted_machines": ["M-103", *downstream_ids],
            "narrative": (
                f"Because 8h exceeds the 0.5h WIP buffer between M-103 and M-104, the outage cascades "
                f"downstream to {', '.join(downstream_ids)} while Line A (M-101, M-102) remains isolated."
            ),
            "metrics": [
                {"label": "Downstream Hit", "value": ", ".join(downstream_ids) or "None"},
                {"label": "Cascade Loss", "value": f"{sim_8h['cascade_units_lost']} units"},
                {"label": "Stages Disrupted", "value": str(len(sim_8h["disrupted_stages"]))},
            ],
        },
        {
            "step": 5,
            "title": "Quantify Total Production Loss",
            "phase_tag": "Impact Analysis",
            "visual_state": "cascade",
            "highlighted_machines": ["M-103", *downstream_ids],
            "narrative": (
                f"Total 24h-window output drops from {sim_8h['normal_vs_simulated']['normal_output_units']} "
                f"to {sim_8h['normal_vs_simulated']['simulated_output_units']} units — a loss of "
                f"{sim_8h['estimated_production_units_lost']} units."
            ),
            "metrics": [
                {"label": "Total Units Lost", "value": f"{sim_8h['estimated_production_units_lost']}"},
                {"label": "Throughput Kept", "value": f"{sim_8h['normal_vs_simulated']['throughput_retained_pct']}%"},
                {"label": "Priority Score", "value": f"{sim_8h['priority_score']} / 100"},
            ],
        },
        {
            "step": 6,
            "title": "Identify Spare-Parts & Safety Stock Gap",
            "phase_tag": "Inventory Check",
            "visual_state": "cascade",
            "highlighted_machines": ["M-103"],
            "narrative": (
                f"Repair consumes {part_info['required_qty']}x {part_info['part_id']} ({part_info['part_name']}). "
                f"Current stock is {part_info['available_stock']} (safety stock {part_info['safety_stock']}), "
                f"leaving status '{part_info['inventory_status']}' with {part_info['lead_time_days']}-day supplier lead time."
            ),
            "metrics": [
                {"label": "Required Part", "value": part_info["part_id"]},
                {"label": "Stock / Safety", "value": f"{part_info['available_stock']} / {part_info['safety_stock']}"},
                {"label": "Urgency", "value": part_info["procurement_urgency"]},
            ],
        },
        {
            "step": 7,
            "title": "Generate Intelligent Recovery Plan",
            "phase_tag": "Recovery Engine",
            "visual_state": "recovering",
            "highlighted_machines": ["M-103", *downstream_ids],
            "narrative": (
                f"Top ranked action: {recovery['recommendations'][0]['action_title']}. "
                f"Paired with pre-staging {part_info['part_id']} and buffering {''.join(downstream_ids)}."
            ),
            "metrics": [
                {"label": "Actions Ranked", "value": str(len(recovery["recommendations"]))},
                {"label": "Top Action", "value": recovery["recommendations"][0]["category"]},
                {"label": "Est. Time Saved", "value": f"{recovery['recommendations'][0]['estimated_downtime_reduction_hours']}h"},
            ],
        },
        {
            "step": 8,
            "title": "Preventive vs. Reactive Outcome",
            "phase_tag": "Strategy ROI",
            "visual_state": "recovering",
            "highlighted_machines": ["M-103"],
            "narrative": (
                f"Acting preventively cuts downtime from {strategy['reactive']['emergency_downtime_hours']}h to "
                f"{strategy['preventive']['planned_downtime_hours']}h and avoids "
                f"{strategy['comparison']['production_units_saved']} lost units "
                f"(estimated savings: ${strategy['comparison']['estimated_cost_savings_usd']})."
            ),
            "metrics": [
                {"label": "Preventive Cost", "value": f"${strategy['preventive']['estimated_total_cost_usd']}"},
                {"label": "Reactive Cost", "value": f"${strategy['reactive']['estimated_total_cost_usd']}"},
                {"label": "Est. Savings", "value": f"${strategy['comparison']['estimated_cost_savings_usd']}"},
            ],
        },
        {
            "step": 9,
            "title": "Recovered Factory State",
            "phase_tag": "Restored Twin",
            "visual_state": "recovered",
            "highlighted_machines": ["M-101", "M-102", "M-103", "M-104"],
            "narrative": (
                "With preventive repair completed and spare parts replenished, M-103 and M-104 return "
                "to synchronized flow across Line A and Line B."
            ),
            "metrics": [
                {"label": "Active Machines", "value": "4 / 4"},
                {"label": "Line Flow", "value": "Synchronized"},
                {"label": "Restored Output", "value": f"{total_rated_hr} u/hr"},
            ],
        },
    ]

    return {
        "primary_machine_id": "M-103",
        "total_steps": len(steps),
        "steps": steps,
        "note": "Guided demo steps are computed live from backend ML, simulation, recovery, and strategy endpoints.",
    }
