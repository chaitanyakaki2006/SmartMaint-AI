"""Explainable Maintenance Priority Scoring Engine."""

from __future__ import annotations

from typing import Any

from app.data import dependencies, inventory, machines
from app.graph import build_dependency_graph, get_downstream_impacts


def compute_maintenance_schedule(failure_model) -> dict[str, Any]:
    """Rank all machines for maintenance using an explainable multi-factor priority score."""
    graph = build_dependency_graph(machines, dependencies)
    max_impact_units_hr = 100.0
    schedule: list[dict[str, Any]] = []

    technicians = {
        "M-101": "K. Verma",
        "M-102": "R. Patel",
        "M-103": "A. Sharma",
        "M-104": "M. Iyer",
    }

    for m in machines:
        feats = [[m["temperature"], m["vibration"], m["operating_hours"], m["previous_failures"]]]
        failure_prob = float(failure_model.predict_proba(feats)[0][1])

        # Downstream exposure for a reference 8h outage
        downstream = get_downstream_impacts(graph, m["machine_id"], downtime_hours=8.0)
        disrupted_downstream = [d for d in downstream if d["effective_downtime_hours"] > 0]
        hourly_cascade = sum(
            next(
                (x["units_per_hour"] for x in machines if x["machine_id"] == d["machine_id"]),
                0,
            )
            * float(d["impact_factor"])
            for d in disrupted_downstream
        )
        total_hourly_impact = float(m["units_per_hour"]) + hourly_cascade
        impact_norm = min(1.0, total_hourly_impact / max_impact_units_hr)

        # Maintenance urgency based on operating hours vs interval
        interval = max(1, int(m.get("maintenance_interval_hours", 500)))
        urgency_ratio = min(1.5, float(m["operating_hours"]) / interval)
        urgency_norm = min(1.0, urgency_ratio / 1.5)

        # Criticality normalized
        crit_norm = min(1.0, float(m["criticality"]) / 100.0)

        # Spare part readiness
        part = next((p for p in inventory if p["part_id"] == m["part_id"]), None)
        req_qty = int(m.get("part_qty_per_repair", 1))
        stock = int(part["stock"]) if part else 0
        safety = int(part["safety_stock"]) if part else 0
        if stock < req_qty:
            part_status = "Shortage"
            part_risk_norm = 1.0
        elif stock < safety:
            part_status = "Low Stock"
            part_risk_norm = 0.75
        else:
            part_status = "Ready"
            part_risk_norm = 0.2

        # Transparent weighted sum (0 - 100)
        weights = {
            "failure_probability": 35.0,
            "criticality": 20.0,
            "production_impact": 20.0,
            "maintenance_urgency": 15.0,
            "spare_part_risk": 10.0,
        }
        breakdown = {
            "failure_probability_pts": round(failure_prob * weights["failure_probability"], 1),
            "criticality_pts": round(crit_norm * weights["criticality"], 1),
            "production_impact_pts": round(impact_norm * weights["production_impact"], 1),
            "maintenance_urgency_pts": round(urgency_norm * weights["maintenance_urgency"], 1),
            "spare_part_risk_pts": round(part_risk_norm * weights["spare_part_risk"], 1),
        }
        priority_score = min(100, round(sum(breakdown.values())))

        if priority_score >= 75:
            tier = "Immediate"
            window = "Within 24 hours"
            est_hours = 6.0
        elif priority_score >= 55:
            tier = "High"
            window = "Within 3 days"
            est_hours = 4.5
        elif priority_score >= 38:
            tier = "Scheduled"
            window = "This week"
            est_hours = 3.0
        else:
            tier = "Monitor"
            window = "Next planned cycle"
            est_hours = 2.0

        explanations = [
            f"Failure probability from sensor model is {round(failure_prob * 100)}% (+{breakdown['failure_probability_pts']} pts).",
            f"Criticality index is {m['criticality']}/100 with {round(total_hourly_impact, 1)} u/hr total line exposure (+{breakdown['criticality_pts'] + breakdown['production_impact_pts']:.1f} pts).",
            f"Operating hours ({m['operating_hours']}h) are at {round((m['operating_hours'] / interval) * 100)}% of the {interval}h service interval (+{breakdown['maintenance_urgency_pts']} pts).",
            (
                f"Required part {m['part_id']} is {part_status} ({stock} in stock vs {safety} safety stock)."
            ),
        ]

        schedule.append(
            {
                "machine_id": m["machine_id"],
                "name": m["name"],
                "line": m["line"],
                "stage": m["stage"],
                "priority_score": priority_score,
                "priority_tier": tier,
                "recommended_window": window,
                "estimated_repair_hours": est_hours,
                "assigned_technician": technicians.get(m["machine_id"], "Plant Maint Team"),
                "failure_probability": round(failure_prob, 3),
                "criticality": m["criticality"],
                "downstream_exposure_count": len(disrupted_downstream),
                "total_hourly_impact_units": round(total_hourly_impact, 1),
                "part_id": m["part_id"],
                "spare_part_status": part_status,
                "score_breakdown": breakdown,
                "explanations": explanations,
            }
        )

    schedule.sort(key=lambda item: item["priority_score"], reverse=True)
    for idx, item in enumerate(schedule, start=1):
        item["rank"] = idx

    total_est_hours = round(sum(item["estimated_repair_hours"] for item in schedule), 1)
    return {
        "schedule": schedule,
        "summary": {
            "total_tasks": len(schedule),
            "immediate_count": sum(1 for s in schedule if s["priority_tier"] == "Immediate"),
            "high_count": sum(1 for s in schedule if s["priority_tier"] == "High"),
            "total_estimated_hours": total_est_hours,
            "weekly_technician_capacity_hours": 40.0,
        },
        "scoring_weights": {
            "failure_probability": "35%",
            "criticality": "20%",
            "production_impact": "20%",
            "maintenance_urgency": "15%",
            "spare_part_risk": "10%",
        },
    }
