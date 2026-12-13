import React from 'react';
import {
  Activity,
  ArrowRight,
  Clock,
  Cpu,
  Gauge,
  GitBranch,
  Package,
  Thermometer,
  Wrench,
} from 'lucide-react';
import type { DependencyEdge, Machine } from '../types';

interface DigitalTwinProps {
  machines: Machine[];
  edges: DependencyEdge[];
  selectedMachineId: string;
  onSelectMachine: (machineId: string) => void;
  onSimulateMachine: (machineId: string) => void;
}

const NODE_WIDTH = 220;
const NODE_HEIGHT = 116;

function getRiskPalette(status: Machine['health_status']) {
  if (status === 'Critical') {
    return {
      stroke: '#f43f5e',
      bg: '#230d18',
      badgeBg: 'rgba(244, 63, 94, 0.2)',
      text: '#fda4af',
      dot: '#fb7185',
    };
  }
  if (status === 'Warning') {
    return {
      stroke: '#f59e0b',
      bg: '#22190b',
      badgeBg: 'rgba(245, 158, 11, 0.2)',
      text: '#fcd34d',
      dot: '#fbbf24',
    };
  }
  return {
    stroke: '#10b981',
    bg: '#0b1f1c',
    badgeBg: 'rgba(16, 185, 129, 0.2)',
    text: '#6ee7b7',
    dot: '#34d399',
  };
}

export const DigitalTwin: React.FC<DigitalTwinProps> = ({
  machines,
  edges,
  selectedMachineId,
  onSelectMachine,
  onSimulateMachine,
}) => {
  const selectedMachine =
    machines.find((m) => m.machine_id === selectedMachineId) ?? machines[0] ?? null;

  const downstreamSet = new Set(selectedMachine?.downstream_ids ?? []);
  const upstreamSet = new Set(selectedMachine?.upstream_ids ?? []);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      {/* Interactive 2D SVG Factory Floor */}
      <section className="xl:col-span-2 glass-panel rounded-2xl p-5 flex flex-col justify-between space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Cpu className="h-4 w-4 text-cyan-400" />
              Interactive 2D Factory Digital Twin
            </h2>
            <p className="text-xs text-slate-400">
              Click any machine to inspect telemetry and highlight downstream production dependencies.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Healthy
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Warning
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" /> Critical
            </span>
          </div>
        </div>

        <div className="rounded-xl bg-[#070e1c] border border-slate-800/90 p-2 overflow-x-auto">
          <svg
            viewBox="0 0 1000 470"
            className="w-full min-w-[700px] h-auto select-none"
            role="img"
            aria-label="Factory Digital Twin Dependency Graph"
          >
            <defs>
              {/* Blueprint grid */}
              <pattern id="twinGrid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path
                  d="M 32 0 L 0 0 0 32"
                  fill="none"
                  stroke="rgba(56, 189, 248, 0.06)"
                  strokeWidth="1"
                />
              </pattern>

              <marker
                id="arrow-default"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
              </marker>
              <marker
                id="arrow-downstream"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" />
              </marker>
            </defs>

            <rect width="1000" height="470" fill="url(#twinGrid)" rx="12" />

            {/* Production Line A Zone */}
            <rect
              x="28"
              y="26"
              width="944"
              height="192"
              rx="14"
              fill="rgba(15, 29, 54, 0.45)"
              stroke="rgba(56, 189, 248, 0.18)"
              strokeDasharray="6 4"
            />
            <text
              x="48"
              y="52"
              fill="#7dd3fc"
              fontSize="12"
              fontWeight="600"
              letterSpacing="1.2"
            >
              LINE A · MACHINING &amp; FORMING
            </text>

            {/* Production Line B Zone */}
            <rect
              x="28"
              y="240"
              width="944"
              height="204"
              rx="14"
              fill="rgba(15, 29, 54, 0.45)"
              stroke="rgba(34, 211, 238, 0.18)"
              strokeDasharray="6 4"
            />
            <text
              x="48"
              y="266"
              fill="#67e8f9"
              fontSize="12"
              fontWeight="600"
              letterSpacing="1.2"
            >
              LINE B · PRECISION ASSEMBLY &amp; DISPATCH
            </text>

            {/* Directed Dependency Edges */}
            {edges.map((edge) => {
              const src = machines.find((m) => m.machine_id === edge.source);
              const dst = machines.find((m) => m.machine_id === edge.target);
              if (!src || !dst) return null;

              const isHighlighted =
                selectedMachine &&
                (edge.source === selectedMachine.machine_id ||
                  (downstreamSet.has(edge.source) && downstreamSet.has(edge.target)));

              const x1 = src.position.x + NODE_WIDTH / 2;
              const y1 = src.position.y + NODE_HEIGHT / 2;
              const x2 = dst.position.x + NODE_WIDTH / 2;
              const y2 = dst.position.y + NODE_HEIGHT / 2;

              // Adjust endpoints to box borders cleanly
              let startX = x1;
              let startY = y1;
              let endX = x2;
              let endY = y2;

              if (Math.abs(y1 - y2) < 10) {
                // Horizontal same-line connection
                startX = src.position.x + NODE_WIDTH;
                endX = dst.position.x - 6;
              } else {
                // Vertical cross-line connection
                startY = src.position.y + NODE_HEIGHT;
                endY = dst.position.y - 6;
              }

              const midX = (startX + endX) / 2;
              const midY = (startY + endY) / 2;

              return (
                <g key={`${edge.source}-${edge.target}`}>
                  <line
                    x1={startX}
                    y1={startY}
                    x2={endX}
                    y2={endY}
                    stroke={isHighlighted ? '#f59e0b' : '#38bdf8'}
                    strokeOpacity={isHighlighted ? 0.95 : 0.45}
                    strokeWidth={isHighlighted ? 3 : 2}
                    strokeDasharray="8 4"
                    className="animate-flow"
                    markerEnd={
                      isHighlighted ? 'url(#arrow-downstream)' : 'url(#arrow-default)'
                    }
                  />
                  <rect
                    x={midX - 46}
                    y={midY - 12}
                    width="92"
                    height="22"
                    rx="6"
                    fill="#091326"
                    stroke={isHighlighted ? '#f59e0b' : '#1e3a5f'}
                    strokeWidth="1"
                  />
                  <text
                    x={midX}
                    y={midY + 3}
                    textAnchor="middle"
                    fill={isHighlighted ? '#fcd34d' : '#94a3b8'}
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {edge.buffer_hours}h buffer
                  </text>
                </g>
              );
            })}

            {/* Machine Nodes */}
            {machines.map((m) => {
              const isSelected = selectedMachine?.machine_id === m.machine_id;
              const isDownstream = downstreamSet.has(m.machine_id);
              const isUpstream = upstreamSet.has(m.machine_id);
              const palette = getRiskPalette(m.health_status);

              const borderStroke = isSelected
                ? '#38bdf8'
                : isDownstream
                ? '#f59e0b'
                : palette.stroke;

              return (
                <g
                  key={m.machine_id}
                  transform={`translate(${m.position.x}, ${m.position.y})`}
                  onClick={() => onSelectMachine(m.machine_id)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectMachine(m.machine_id);
                    }
                  }}
                >
                  {/* Selection / Downstream Outer Halo */}
                  {(isSelected || isDownstream) && (
                    <rect
                      x="-5"
                      y="-5"
                      width={NODE_WIDTH + 10}
                      height={NODE_HEIGHT + 10}
                      rx="16"
                      fill="none"
                      stroke={isSelected ? '#38bdf8' : '#f59e0b'}
                      strokeOpacity="0.45"
                      strokeWidth="2"
                      strokeDasharray={isDownstream ? '5 3' : undefined}
                    />
                  )}

                  {/* Card Body */}
                  <rect
                    width={NODE_WIDTH}
                    height={NODE_HEIGHT}
                    rx="12"
                    fill={palette.bg}
                    stroke={borderStroke}
                    strokeWidth={isSelected ? 2.5 : 1.5}
                  />

                  {/* Header strip */}
                  <circle cx="18" cy="22" r="5" fill={palette.dot} />
                  <text
                    x="30"
                    y="26"
                    fill="#7dd3fc"
                    fontSize="12"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {m.machine_id}
                  </text>

                  {/* Relation Tag */}
                  {(isSelected || isDownstream || isUpstream) && (
                    <g transform={`translate(${NODE_WIDTH - 86}, 10)`}>
                      <rect
                        width="76"
                        height="18"
                        rx="5"
                        fill={
                          isSelected
                            ? 'rgba(56, 189, 248, 0.22)'
                            : isDownstream
                            ? 'rgba(245, 158, 11, 0.22)'
                            : 'rgba(148, 163, 184, 0.16)'
                        }
                      />
                      <text
                        x="38"
                        y="12.5"
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="600"
                        fontFamily="JetBrains Mono, monospace"
                        fill={
                          isSelected
                            ? '#7dd3fc'
                            : isDownstream
                            ? '#fcd34d'
                            : '#cbd5e1'
                        }
                      >
                        {isSelected ? 'SELECTED' : isDownstream ? 'DOWNSTREAM' : 'UPSTREAM'}
                      </text>
                    </g>
                  )}

                  {/* Machine Name */}
                  <text x="14" y="49" fill="#f8fafc" fontSize="14" fontWeight="600">
                    {m.name}
                  </text>
                  <text x="14" y="66" fill="#94a3b8" fontSize="10.5">
                    {m.stage}
                  </text>

                  {/* Telemetry Footer */}
                  <line x1="14" y1="78" x2={NODE_WIDTH - 14} y2="78" stroke="#1e293b" />
                  <text
                    x="14"
                    y="98"
                    fill="#cbd5e1"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {m.temperature}°C · {m.vibration}mm/s
                  </text>

                  <rect
                    x={NODE_WIDTH - 64}
                    y="84"
                    width="50"
                    height="20"
                    rx="6"
                    fill={palette.badgeBg}
                  />
                  <text
                    x={NODE_WIDTH - 39}
                    y="98"
                    textAnchor="middle"
                    fill={palette.text}
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {Math.round(m.failure_risk * 100)}%
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <GitBranch className="h-3.5 w-3.5 text-cyan-400" />
            Directed edges propagate failure only when downtime exceeds WIP buffer hours.
          </span>
          <span className="font-mono text-[11px] text-slate-500">
            Synthetic sensor telemetry · Click node to inspect
          </span>
        </div>
      </section>

      {/* Machine Inspector Panel */}
      <section className="glass-panel rounded-2xl p-5 flex flex-col justify-between space-y-5">
        {selectedMachine ? (
          <>
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                      {selectedMachine.machine_id}
                    </span>
                    <span className="text-xs text-slate-400">{selectedMachine.line}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-white mt-1.5">
                    {selectedMachine.name}
                  </h3>
                  <p className="text-xs text-slate-400">{selectedMachine.stage}</p>
                </div>

                <span
                  className={`text-xs font-mono px-2.5 py-1 rounded-full border ${
                    selectedMachine.health_status === 'Critical'
                      ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                      : selectedMachine.health_status === 'Warning'
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                  }`}
                >
                  {selectedMachine.health_status}
                </span>
              </div>

              {/* Telemetry Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Thermometer className="h-3.5 w-3.5 text-amber-400" />
                    Temperature
                  </div>
                  <div className="text-base font-mono font-semibold text-white mt-1">
                    {selectedMachine.temperature} °C
                  </div>
                </div>
                <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Activity className="h-3.5 w-3.5 text-cyan-400" />
                    Vibration
                  </div>
                  <div className="text-base font-mono font-semibold text-white mt-1">
                    {selectedMachine.vibration} mm/s
                  </div>
                </div>
                <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Clock className="h-3.5 w-3.5 text-sky-400" />
                    Operating Hours
                  </div>
                  <div className="text-base font-mono font-semibold text-white mt-1">
                    {selectedMachine.operating_hours} hrs
                  </div>
                </div>
                <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Gauge className="h-3.5 w-3.5 text-rose-400" />
                    Model Risk Score
                  </div>
                  <div className="text-base font-mono font-semibold text-white mt-1">
                    {Math.round(selectedMachine.failure_risk * 100)}% ({selectedMachine.risk_label})
                  </div>
                </div>
              </div>

              {/* Criticality & Maintenance */}
              <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Criticality Index</span>
                  <span className="font-mono text-white font-semibold">
                    {selectedMachine.criticality} / 100
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Rated Throughput</span>
                  <span className="font-mono text-slate-200">
                    {selectedMachine.units_per_hour} units/hr
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 inline-flex items-center gap-1">
                    <Wrench className="h-3 w-3 text-slate-500" />
                    Last Maintenance
                  </span>
                  <span className="font-mono text-slate-200">
                    {selectedMachine.last_maintenance}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Prior Breakdowns</span>
                  <span className="font-mono text-slate-200">
                    {selectedMachine.previous_failures} logged
                  </span>
                </div>
              </div>

              {/* Required Spare Part */}
              <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3.5 space-y-1.5 text-xs">
                <div className="flex items-center gap-1.5 text-slate-400 font-medium">
                  <Package className="h-3.5 w-3.5 text-cyan-400" />
                  Required Spare Part
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-white">
                    {selectedMachine.required_part?.name ?? selectedMachine.part_id}
                  </span>
                  <span className="font-mono text-cyan-300">{selectedMachine.part_id}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>
                    In Stock: <strong className="text-slate-200">{selectedMachine.required_part?.stock ?? 0}</strong> (Safety: {selectedMachine.required_part?.safety_stock ?? 0})
                  </span>
                  <span>Req/Repair: {selectedMachine.part_qty_per_repair}</span>
                </div>
              </div>

              {/* Dependencies */}
              <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Upstream Feeders</span>
                  <span className="font-mono text-slate-200">
                    {selectedMachine.upstream_ids.length > 0
                      ? selectedMachine.upstream_ids.join(', ')
                      : 'None (Entry Node)'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Downstream Impacted</span>
                  <span className="font-mono text-amber-300">
                    {selectedMachine.downstream_ids.length > 0
                      ? selectedMachine.downstream_ids.join(', ')
                      : 'None (Terminal Node)'}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSimulateMachine(selectedMachine.machine_id)}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-500 hover:from-sky-500 hover:to-cyan-400 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition shadow-glow"
            >
              Simulate Breakdown for {selectedMachine.machine_id}
              <ArrowRight className="h-4 w-4" />
            </button>
          </>
        ) : (
          <p className="text-sm text-slate-400">Select a machine node to inspect details.</p>
        )}
      </section>
    </div>
  );
};
