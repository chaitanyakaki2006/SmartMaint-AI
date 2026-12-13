"""Directed factory dependency graph utilities using NetworkX."""

from __future__ import annotations

from typing import Any
import networkx as nx


def build_dependency_graph(
    machines: list[dict[str, Any]],
    edges: list[dict[str, Any]],
) -> nx.DiGraph:
    """Build a directed dependency graph from machine nodes and flow edges."""
    graph = nx.DiGraph()
    for machine in machines:
        graph.add_node(machine["machine_id"], **machine)
    for edge in edges:
        graph.add_edge(
            edge["source"],
            edge["target"],
            flow_label=edge.get("flow_label", "Material Flow"),
            buffer_hours=float(edge.get("buffer_hours", 0.0)),
            impact_factor=float(edge.get("impact_factor", 1.0)),
        )
    return graph


def get_downstream_impacts(
    graph: nx.DiGraph,
    source_machine_id: str,
    downtime_hours: float,
) -> list[dict[str, Any]]:
    """Propagate downtime along directed downstream edges, accounting for WIP buffers.

    A downstream machine is only disrupted if the upstream downtime exceeds the
    cumulative WIP buffer along the path.
    """
    if source_machine_id not in graph:
        return []

    impacts: list[dict[str, Any]] = []
    # BFS over directed edges tracking cumulative buffer & compounded impact
    queue: list[tuple[str, int, float, float]] = [(source_machine_id, 0, 0.0, 1.0)]
    best_by_node: dict[str, dict[str, Any]] = {}

    while queue:
        current_id, hop, cum_buffer, cum_factor = queue.pop(0)
        for neighbor_id in graph.successors(current_id):
            edge_data = graph.get_edge_data(current_id, neighbor_id) or {}
            next_buffer = cum_buffer + float(edge_data.get("buffer_hours", 0.0))
            next_factor = cum_factor * float(edge_data.get("impact_factor", 1.0))
            next_hop = hop + 1

            raw_excess = max(0.0, downtime_hours - next_buffer)
            effective_downtime = round(raw_excess * next_factor, 2)
            node_data = graph.nodes[neighbor_id]
            units_lost = round(effective_downtime * float(node_data.get("units_per_hour", 0)))

            existing = best_by_node.get(neighbor_id)
            if existing is None or effective_downtime > existing["effective_downtime_hours"]:
                best_by_node[neighbor_id] = {
                    "machine_id": neighbor_id,
                    "name": node_data.get("name", neighbor_id),
                    "line": node_data.get("line", ""),
                    "stage": node_data.get("stage", ""),
                    "hop": next_hop,
                    "cumulative_buffer_hours": round(next_buffer, 2),
                    "impact_factor": round(next_factor, 2),
                    "effective_downtime_hours": effective_downtime,
                    "estimated_units_lost": units_lost,
                    "status": "Disrupted" if effective_downtime > 0 else "Buffered",
                }

            queue.append((neighbor_id, next_hop, next_buffer, next_factor))

    impacts = sorted(best_by_node.values(), key=lambda item: (item["hop"], item["machine_id"]))
    return impacts


def get_upstream_ids(graph: nx.DiGraph, machine_id: str) -> list[str]:
    """Return all upstream machine IDs feeding into the given machine."""
    if machine_id not in graph:
        return []
    return sorted(nx.ancestors(graph, machine_id))


def get_downstream_ids(graph: nx.DiGraph, machine_id: str) -> list[str]:
    """Return all downstream machine IDs fed by the given machine."""
    if machine_id not in graph:
        return []
    return sorted(nx.descendants(graph, machine_id))
