import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Presentation, RotateCcw } from 'lucide-react';
import { api } from '../api';
import type { GuidedDemoResponse } from '../types';

export const DemoMode: React.FC = () => {
  const [data, setData] = useState<GuidedDemoResponse | null>(null);
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    api
      .getGuidedDemo()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load guided demo'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="glass-panel rounded-2xl p-8 text-sm text-slate-400">Preparing live M-103 hackathon demonstration...</div>;
  }
  if (error || !data) {
    return <div className="glass-panel rounded-2xl p-6 text-sm text-rose-300">{error || 'Demo unavailable.'}</div>;
  }

  const current = data.steps[stepIdx];
  const highlighted = new Set(current.highlighted_machines);

  const getNodeColor = (machineId: string) => {
    const isHit = highlighted.has(machineId);
    if (current.visual_state === 'normal' || current.visual_state === 'recovered') {
      return { fill: '#0b1f1c', stroke: '#10b981', text: '#6ee7b7', label: 'HEALTHY' };
    }
    if (current.visual_state === 'warning') {
      return isHit
        ? { fill: '#22190b', stroke: '#f59e0b', text: '#fcd34d', label: 'AT RISK' }
        : { fill: '#0b1f1c', stroke: '#10b981', text: '#6ee7b7', label: 'HEALTHY' };
    }
    if (current.visual_state === 'failure' || current.visual_state === 'cascade') {
      if (machineId === 'M-103') {
        return { fill: '#101522', stroke: '#f43f5e', text: '#fda4af', label: 'OFFLINE' };
      }
      if (isHit) {
        return { fill: '#230d18', stroke: '#f59e0b', text: '#fcd34d', label: 'CASCADED' };
      }
      return { fill: '#0b1f1c', stroke: '#10b981', text: '#6ee7b7', label: 'ISOLATED' };
    }
    // recovering
    return isHit
      ? { fill: '#0a202d', stroke: '#22d3ee', text: '#67e8f9', label: 'RECOVERING' }
      : { fill: '#0b1f1c', stroke: '#10b981', text: '#6ee7b7', label: 'HEALTHY' };
  };

  const nodes = [
    { id: 'M-101', name: 'CNC Cutting', x: 40, y: 40 },
    { id: 'M-102', name: 'Hydraulic Press', x: 260, y: 40 },
    { id: 'M-103', name: 'Assembly Robot', x: 480, y: 40 },
    { id: 'M-104', name: 'Conveyor Motor', x: 700, y: 40 },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Stepper Controls */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-cyan-400 flex items-center gap-1.5">
              <Presentation className="h-4 w-4" />
              HACKATHON DEMONSTRATION MODE · PRIMARY ASSET: {data.primary_machine_id}
            </div>
            <h2 className="text-lg font-semibold text-white mt-1">
              Step {current.step} of {data.total_steps}: {current.title}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setStepIdx(0)}
              className="px-3 py-2 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 inline-flex items-center gap-1"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
            <button
              type="button"
              disabled={stepIdx === 0}
              onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
              className="px-3.5 py-2 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 inline-flex items-center gap-1 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous Step
            </button>
            <button
              type="button"
              disabled={stepIdx === data.steps.length - 1}
              onClick={() => setStepIdx((s) => Math.min(data.steps.length - 1, s + 1))}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-sky-500 to-cyan-400 hover:from-sky-400 hover:to-cyan-300 text-slate-950 inline-flex items-center gap-1 disabled:opacity-40 shadow-glow"
            >
              Next Step
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="grid grid-cols-9 gap-1.5">
          {data.steps.map((s, idx) => (
            <button
              key={s.step}
              type="button"
              onClick={() => setStepIdx(idx)}
              title={s.title}
              className={`h-2 rounded-full transition ${
                idx <= stepIdx ? 'bg-cyan-400' : 'bg-slate-800 hover:bg-slate-700'
              }`}
            />
          ))}
        </div>
      </section>

      {/* Live Animated Mini-Twin Stage */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-mono uppercase px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
            {current.phase_tag}
          </span>
          <span className="text-xs font-mono text-slate-400">
            Visual State: {current.visual_state.toUpperCase()}
          </span>
        </div>

        <div className="rounded-xl bg-[#070e1c] border border-slate-800 p-3 overflow-x-auto">
          <svg viewBox="0 0 920 155" className="w-full min-w-[640px] h-auto">
            {[0, 1, 2].map((i) => {
              const x1 = nodes[i].x + 170;
              const x2 = nodes[i + 1].x;
              const isBrokenEdge =
                (current.visual_state === 'failure' || current.visual_state === 'cascade') && i === 2;
              return (
                <g key={i}>
                  <line
                    x1={x1}
                    y1={78}
                    x2={x2}
                    y2={78}
                    stroke={isBrokenEdge ? '#f43f5e' : '#38bdf8'}
                    strokeWidth={isBrokenEdge ? 3 : 2}
                    strokeDasharray="6 4"
                    className={isBrokenEdge ? undefined : 'animate-flow'}
                  />
                  {!isBrokenEdge && (
                    <circle r="3.5" fill="#38bdf8">
                      <animateMotion dur="1.8s" repeatCount="indefinite" path={`M ${x1} 78 L ${x2} 78`} />
                    </circle>
                  )}
                </g>
              );
            })}

            {nodes.map((n) => {
              const style = getNodeColor(n.id);
              return (
                <g key={n.id} transform={`translate(${n.x}, ${n.y})`}>
                  <rect
                    width="170"
                    height="76"
                    rx="12"
                    fill={style.fill}
                    stroke={style.stroke}
                    strokeWidth="2"
                  />
                  <text x="12" y="24" fill="#7dd3fc" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                    {n.id}
                  </text>
                  <text x="158" y="24" textAnchor="end" fill={style.text} fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                    {style.label}
                  </text>
                  <text x="12" y="50" fill="#f8fafc" fontSize="13" fontWeight="600">
                    {n.name}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <p className="text-sm text-slate-200 leading-relaxed">{current.narrative}</p>

        {/* Live Step Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          {current.metrics.map((m) => (
            <div key={m.label} className="rounded-xl bg-slate-900/80 border border-slate-800 p-3.5">
              <div className="text-xs text-slate-400">{m.label}</div>
              <div className="text-xl font-mono font-semibold text-cyan-300 mt-1">{m.value}</div>
            </div>
          ))}
        </div>

        <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-800">{data.note}</p>
      </section>
    </div>
  );
};
