"""Grounded rule-based AI Operations Assistant using live application data."""

from __future__ import annotations

import re
from typing import Any

from app.data import inventory, machines
from app.forecasting import get_all_forecasts
from app.maintenance import compute_maintenance_schedule
from app.simulator import simulate_failure


def answer_operations_question(question: str, failure_model) -> dict[str, Any]:
    """Answer factory operations questions using real backend state, simulation, and forecasts."""
    q = question.strip()
    q_lower = q.lower()

    schedule_data = compute_maintenance_schedule(failure_model)
    schedule = schedule_data["schedule"]
    forecasts = get_all_forecasts()

    # Check if user asked about a specific machine failure ("what happens if M-103 fails...")
    machine_match = re.search(r"\b(m-?10[1-4])\b", q_lower)
    if machine_match and any(
        kw in q_lower for kw in ("fail", "breaks", "down", "happen", "simulate", "outage", "stop")
    ):
        raw_id = machine_match.group(1).upper()
        machine_id = raw_id if "-" in raw_id else f"{raw_id[0]}-{raw_id[1:]}"
        machine = next((m for m in machines if m["machine_id"] == machine_id), None)
        if machine:
            sim = simulate_failure(machine, inventory, failure_day=1, downtime_hours=8.0)
            downstream_names = [
                f"{d['machine_id']} ({d['name']})" for d in sim["downstream_affected_machines"]
            ]
            downstream_text = (
                f"It will also cascade to {', '.join(downstream_names)}."
                if downstream_names
                else "No downstream machines are disrupted beyond existing WIP buffers."
            )
            part_info = sim["spare_parts_required"]
            answer = (
                f"If {machine['machine_id']} ({machine['name']}) fails for a reference 8-hour outage tomorrow: "
                f"estimated production loss is {sim['estimated_production_units_lost']} units "
                f"({sim['direct_units_lost']} direct + {sim['cascade_units_lost']} cascade). "
                f"{downstream_text} "
                f"Required spare part is {part_info['part_id']} ({part_info['part_name']}): "
                f"{part_info['required_qty']} unit(s) needed vs {part_info['available_stock']} in stock "
                f"(status: {part_info['inventory_status']})."
            )
            return {
                "question": q,
                "intent": "what_if_simulation",
                "answer": answer,
                "data_sources": ["What-If Simulator", "Dependency Graph", "Inventory"],
                "supporting_metrics": {
                    "machine_id": machine_id,
                    "downtime_hours": 8.0,
                    "units_lost": sim["estimated_production_units_lost"],
                    "downstream_disrupted": len(sim["downstream_affected_machines"]),
                    "inventory_status": part_info["inventory_status"],
                },
                "suggested_followups": [
                    "Which machine needs maintenance first?",
                    "Which spare parts should we purchase?",
                    "How can we reduce production downtime?",
                ],
            }

    # Priority / which machine first
    if any(kw in q_lower for kw in ("first", "priority", "urgent", "maintenance", "schedule")):
        top = schedule[0]
        second = schedule[1] if len(schedule) > 1 else None
        second_text = (
            f" Second is {second['machine_id']} ({second['name']}) at score {second['priority_score']}/100 ({second['priority_tier']})."
            if second
            else ""
        )
        answer = (
            f"{top['machine_id']} ({top['name']}) on {top['line']} should receive maintenance first "
            f"with a priority score of {top['priority_score']}/100 ({top['priority_tier']} — {top['recommended_window']}). "
            f"Key drivers: {round(top['failure_probability'] * 100)}% model failure risk, "
            f"criticality {top['criticality']}/100, and {top['spare_part_status']} status for {top['part_id']}."
            f"{second_text}"
        )
        return {
            "question": q,
            "intent": "maintenance_priority",
            "answer": answer,
            "data_sources": ["Maintenance Priority Engine", "RF Failure Model", "Inventory"],
            "supporting_metrics": {
                "top_machine": top["machine_id"],
                "priority_score": top["priority_score"],
                "recommended_window": top["recommended_window"],
            },
            "suggested_followups": [
                f"What happens if {top['machine_id']} fails tomorrow?",
                "Which spare parts should we purchase?",
                "Which production line has the highest risk?",
            ],
        }

    # Spare parts / purchase / order / inventory
    if any(kw in q_lower for kw in ("spare", "part", "order", "purchase", "buy", "stock", "inventory")):
        to_order = [i for i in forecasts["items"] if i["recommended_procurement_qty"] > 0]
        to_order.sort(key=lambda x: (x["shortage_prediction"] != "Immediate Shortage Risk", -x["recommended_procurement_qty"]))
        if not to_order:
            answer = "All spare-part SKUs currently cover the 30-day forecasted demand plus safety stock."
        else:
            lines = [
                f"{i['part_id']} ({i['name']}): order {i['recommended_procurement_qty']} units "
                f"(stock {i['current_stock']}, 30d forecast {i['forecast_30d']}, lead time {i['lead_time_days']}d — {i['shortage_prediction']})"
                for i in to_order
            ]
            answer = (
                f"Recommended spare-parts procurement ({len(to_order)} SKUs, estimated total ${forecasts['summary']['total_recommended_spend']}): "
                + "; ".join(lines)
                + "."
            )
        return {
            "question": q,
            "intent": "spare_parts_procurement",
            "answer": answer,
            "data_sources": ["Demand Forecasting", "Inventory"],
            "supporting_metrics": forecasts["summary"],
            "suggested_followups": [
                "Which machine needs maintenance first?",
                "What happens if M-102 fails tomorrow?",
                "How can we reduce production downtime?",
            ],
        }

    # Production line risk
    if any(kw in q_lower for kw in ("line", "vulnerable", "highest risk")):
        line_stats: dict[str, list[dict[str, Any]]] = {}
        for item in schedule:
            line_stats.setdefault(item["line"], []).append(item)

        line_summaries = []
        for line_name, items in sorted(line_stats.items()):
            avg_risk = round(sum(i["failure_probability"] for i in items) / len(items), 3)
            max_score = max(i["priority_score"] for i in items)
            line_summaries.append((line_name, avg_risk, max_score, items))

        line_summaries.sort(key=lambda x: x[1], reverse=True)
        highest = line_summaries[0]
        names = ", ".join(f"{i['machine_id']} ({round(i['failure_probability'] * 100)}%)" for i in highest[3])
        answer = (
            f"{highest[0]} has the highest average failure risk at {round(highest[1] * 100)}% "
            f"(peak priority score {highest[2]}/100), driven by {names}."
        )
        return {
            "question": q,
            "intent": "line_risk_comparison",
            "answer": answer,
            "data_sources": ["RF Failure Model", "Maintenance Priority Engine"],
            "supporting_metrics": {
                "highest_risk_line": highest[0],
                "average_risk": highest[1],
            },
            "suggested_followups": [
                "Which machine needs maintenance first?",
                "What happens if M-103 fails tomorrow?",
                "How can we reduce production downtime?",
            ],
        }

    # Reduce downtime / optimization advice
    if any(kw in q_lower for kw in ("reduce", "downtime", "optimize", "mitigate", "improve")):
        top = schedule[0]
        shortage_parts = [
            i["part_id"]
            for i in forecasts["items"]
            if i["shortage_prediction"] in ("Immediate Shortage Risk", "Below Reorder Point")
        ]
        parts_str = ", ".join(shortage_parts) if shortage_parts else "none currently critical"
        answer = (
            f"To reduce expected downtime: (1) Prioritize {top['machine_id']} ({top['name']}) {top['recommended_window'].lower()} "
            f"to prevent an 8h outage that would disrupt {1 + top['downstream_exposure_count']} machine(s); "
            f"(2) Replenish high-risk spare parts ({parts_str}) ahead of supplier lead times; "
            f"(3) Maintain WIP buffers between Line A (M-101/M-102) and Line B (M-103/M-104) to absorb short upstream stops."
        )
        return {
            "question": q,
            "intent": "downtime_reduction",
            "answer": answer,
            "data_sources": ["Maintenance Priority Engine", "Demand Forecasting", "Dependency Graph"],
            "supporting_metrics": {
                "top_priority_machine": top["machine_id"],
                "at_risk_parts": shortage_parts,
            },
            "suggested_followups": [
                "Which machine needs maintenance first?",
                "Which spare parts should we purchase?",
                "What happens if M-103 fails tomorrow?",
            ],
        }

    # General fallback grounded in current state
    top = schedule[0]
    answer = (
        f"Plant summary from live backend data: {len(schedule)} machines monitored. "
        f"Highest maintenance priority is {top['machine_id']} ({top['name']}, score {top['priority_score']}/100, {top['priority_tier']}). "
        f"{forecasts['summary']['skus_needing_reorder']} of {forecasts['summary']['total_skus']} spare-part SKUs have reorder recommendations. "
        f"Ask about a specific machine failure (e.g., M-103), maintenance priority, spare-part orders, or line risk."
    )
    return {
        "question": q,
        "intent": "general_overview",
        "answer": answer,
        "data_sources": ["Dashboard Summary", "Maintenance Priority Engine", "Demand Forecasting"],
        "supporting_metrics": {
            "top_priority_machine": top["machine_id"],
            "skus_needing_reorder": forecasts["summary"]["skus_needing_reorder"],
        },
        "suggested_followups": [
            "Which machine needs maintenance first?",
            "What happens if M-103 fails tomorrow?",
            "Which spare parts should we purchase?",
            "Which production line has the highest risk?",
        ],
    }
