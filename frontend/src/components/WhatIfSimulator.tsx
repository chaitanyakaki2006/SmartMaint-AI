import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  CheckCircle2,
  FlaskConical,
  GitFork,
  History,
  PackageCheck,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api';
import type { Machine, SimulationHistoryItem, SimulationResponse } from '../types';

interface WhatIfSimulatorProps {
  machines: Machine[];
  selectedMachineId: string;
  onSelectMachine: (machineId: string) => void;
}

export const WhatIfSimulator: React.FC<WhatIfSimulatorProps> = ({
  machines,
  selectedMachineId,
  onSelectMachine,
}) => {
  const [failureDay, setFailureDay] = useState<number>(1);
  const [downtimeHours, setDowntimeHours] = useState<number>(8);
  const [useStockOverride, setUseStockOverride] = useState<boolean>(false);
  const [stockOverride, setStockOverride] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [result, setResult] = useState<SimulationResponse | null>(null);
  const [history, setHistory] = useState<SimulationHistoryItem[]>([]);

  const selectedMachine = machines.find((m) => m.machine_id === selectedMachineId);

  const loadHistory = () => {
    api
      .getSimulationHistory()
      .then(setHistory)
      .catch(() => {});
  };

  useEffect(() => {
    loadHistory();
  }, []);

  useEffect(() => {
    if (selectedMachine?.required_part && !useStockOverride) {
      setStockOverride(selectedMachine.required_part.stock);
    }
  }, [selectedMachine, useStockOverride]);

  async function handleRunSimulation(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await api.runSimulation({
        machine_id: selectedMachineId,
        failure_day: Number(failureDay),
        downtime_hours: Number(downtimeHours),
        stock_override: useStockOverride ? Number(stockOverride) : null,
      });
      setResult(response);
      loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation failed.');
    } finally {
      setLoading(false);
    }
  }

  // Run an initial simulation automatically when machines load or user switches tab with a machine
  useEffect(() => {
    if (machines.length > 0 && !result) {
      handleRunSimulation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [machines.length]);

  const comparisonData = result
    ? [
        {
          name: 'Normal Baseline',
          units: result.normal_vs_simulated.normal_output_units,
          fill: '#10b981',
        },
        {
          name: 'Simulated Output',
          units: result.normal_vs_simulated.simulated_output_units,
          fill: '#38bdf8',
        },
        {
          name: 'Units Lost',
          units: result.normal_vs_simulated.units_lost,
          fill: '#f43f5e',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Controls Panel */}
      <form onSubmit={handleRunSimulation} className="glass-panel rounded-2xl p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-cyan-400" />
              What-If Factory Breakdown Simulator
            </h2>
            <p className="text-xs text-slate-400">
              Model machine failure timing, repair duration, and spare-part availability to quantify downstream cascade.
            </p>
          </div>
          <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
            SIMULATED ESTIMATE
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Machine Select */}
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Target Machine</span>
            <select
              value={selectedMachineId}
              onChange={(e) => onSelectMachine(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-sky-400"
            >
              {machines.map((m) => (
                <option key={m.machine_id} value={m.machine_id}>
                  {m.machine_id} — {m.name} ({m.line})
                </option>
              ))}
            </select>
          </label>

          {/* Failure Day */}
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">
              Simulated Failure Day (0–30)
            </span>
            <input
              type="number"
              min={0}
              max={30}
              value={failureDay}
              onChange={(e) => setFailureDay(Math.max(0, Math.min(30, Number(e.target.value))))}
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2.5 text-sm font-mono text-white focus:outline-none focus:border-sky-400"
            />
          </label>

          {/* Downtime Duration */}
          <div className="space-y-1.5">
            <label className="block">
              <span className="text-xs font-medium text-slate-300">
                Downtime Duration (hours)
              </span>
              <input
                type="number"
                min={1}
                max={168}
                step={0.5}
                value={downtimeHours}
                onChange={(e) =>
                  setDowntimeHours(Math.max(1, Math.min(168, Number(e.target.value))))
                }
                className="mt-1.5 w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2.5 text-sm font-mono text-white focus:outline-none focus:border-sky-400"
              />
            </label>
            <div className="flex items-center gap-1.5">
              {[2, 8, 24, 48].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDowntimeHours(preset)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono border transition ${
                    downtimeHours === preset
                      ? 'bg-sky-500/20 text-sky-300 border-sky-400/50'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {preset}h
                </button>
              ))}
            </div>
          </div>

          {/* Spare-Part Stock Override */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">Spare-Part Stock</span>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-cyan-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useStockOverride}
                  onChange={(e) => setUseStockOverride(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 text-sky-500"
                />
                Override
              </label>
            </div>
            <input
              type="number"
              min={0}
              max={500}
              disabled={!useStockOverride}
              value={
                useStockOverride
                  ? stockOverride
                  : selectedMachine?.required_part?.stock ?? 0
              }
              onChange={(e) => setStockOverride(Math.max(0, Number(e.target.value)))}
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2.5 text-sm font-mono text-white disabled:opacity-50 focus:outline-none focus:border-sky-400"
            />
            <p className="text-[11px] text-slate-400">
              Part: <span className="font-mono text-slate-300">{selectedMachine?.part_id}</span>{' '}
              (Actual: {selectedMachine?.required_part?.stock ?? 0})
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between flex-wrap gap-3 pt-2 border-t border-slate-800/80">
          <div className="text-xs text-slate-400">
            {error ? (
              <span className="text-rose-400 inline-flex items-center gap-1.5">
                <AlertCircle className="h-4 w-4" />
                {error}
              </span>
            ) : (
              <span>
                Adjust parameters above and run to evaluate directed downstream impact.
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 hover:from-sky-400 hover:to-cyan-300 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 transition shadow-glow disabled:opacity-60"
          >
            <Play className="h-4 w-4 fill-current" />
            {loading ? 'Running Simulation...' : 'Run Breakdown Simulation'}
          </button>
        </div>
      </form>

      {/* Simulation Results */}
      {result && (
        <div className="space-y-6">
          {/* Top Impact KPIs */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <article className="glass-panel rounded-2xl p-4">
              <span className="text-xs uppercase tracking-wider text-slate-400">
                Total Units Lost
              </span>
              <div className="mt-2 text-2xl font-mono font-semibold text-rose-300">
                {result.estimated_production_units_lost} units
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Direct: {result.direct_units_lost} · Cascade: {result.cascade_units_lost}
              </p>
            </article>

            <article className="glass-panel rounded-2xl p-4">
              <span className="text-xs uppercase tracking-wider text-slate-400">
                Machines Disrupted
              </span>
              <div className="mt-2 text-2xl font-mono font-semibold text-amber-300">
                {result.normal_vs_simulated.simulated_disrupted_machines} /{' '}
                {result.normal_vs_simulated.normal_active_machines}
              </div>
              <p className="mt-1 text-xs text-slate-400">
                {result.disrupted_stages.length} production stage(s) impacted
              </p>
            </article>

            <article className="glass-panel rounded-2xl p-4">
              <span className="text-xs uppercase tracking-wider text-slate-400">
                Spare-Part Gap
              </span>
              <div
                className={`mt-2 text-2xl font-mono font-semibold ${
                  result.spare_parts_required.shortage_qty > 0
                    ? 'text-rose-300'
                    : 'text-emerald-300'
                }`}
              >
                {result.spare_parts_required.shortage_qty > 0
                  ? `-${result.spare_parts_required.shortage_qty} Short`
                  : 'Covered'}
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Req {result.spare_parts_required.required_qty} · Avail{' '}
                {result.spare_parts_required.available_stock} (
                {result.spare_parts_required.part_id})
              </p>
            </article>

            <article className="glass-panel rounded-2xl p-4">
              <span className="text-xs uppercase tracking-wider text-slate-400">
                Throughput Retained
              </span>
              <div className="mt-2 text-2xl font-mono font-semibold text-cyan-300">
                {result.normal_vs_simulated.throughput_retained_pct}%
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Priority Score: {result.priority_score} / 100
              </p>
            </article>
          </section>

          {/* Normal vs Simulated Comparison + Downstream Cascade */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <section className="glass-panel rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Normal vs. Simulated Output ({result.normal_vs_simulated.comparison_window_hours}h Window)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Before-versus-after factory unit production comparison.
                  </p>
                </div>
              </div>

              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonData} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0b1528',
                        borderColor: '#1e3a5f',
                        borderRadius: '10px',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="units" name="Units" radius={[6, 6, 0, 0]}>
                      {comparisonData.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Downstream Cascade & Disrupted Stages */}
            <section className="glass-panel rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <GitFork className="h-4 w-4 text-amber-400" />
                <h3 className="text-base font-semibold text-white">
                  Dependency Propagation &amp; Disrupted Stages
                </h3>
              </div>

              <div className="flex flex-wrap gap-2">
                {result.disrupted_stages.map((stage) => (
                  <span
                    key={stage}
                    className="text-xs px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-200 border border-rose-500/30"
                  >
                    {stage}
                  </span>
                ))}
              </div>

              <div className="space-y-2.5">
                {/* Direct machine */}
                <div className="rounded-xl bg-rose-950/30 border border-rose-500/35 p-3 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-mono text-rose-300">
                      DIRECT FAILURE · {result.directly_affected_machine.machine_id}
                    </div>
                    <div className="text-sm font-medium text-white">
                      {result.directly_affected_machine.name}
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs">
                    <div className="text-rose-300">
                      -{result.directly_affected_machine.estimated_units_lost} units
                    </div>
                    <div className="text-slate-400">
                      {result.directly_affected_machine.effective_downtime_hours}h down
                    </div>
                  </div>
                </div>

                {/* Downstream disrupted */}
                {result.downstream_affected_machines.length === 0 ? (
                  <div className="rounded-xl bg-emerald-950/20 border border-emerald-500/25 p-3 text-xs text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    No downstream machines are disrupted beyond existing WIP buffers.
                  </div>
                ) : (
                  result.downstream_affected_machines.map((dm) => (
                    <div
                      key={dm.machine_id}
                      className="rounded-xl bg-amber-950/20 border border-amber-500/30 p-3 flex items-center justify-between"
                    >
                      <div>
                        <div className="text-xs font-mono text-amber-300">
                          CASCADE HOP {dm.hop} · {dm.machine_id} ({dm.cumulative_buffer_hours}h buffer)
                        </div>
                        <div className="text-sm font-medium text-white">{dm.name}</div>
                      </div>
                      <div className="text-right font-mono text-xs">
                        <div className="text-amber-300">-{dm.estimated_units_lost} units</div>
                        <div className="text-slate-400">{dm.effective_downtime_hours}h effective</div>
                      </div>
                    </div>
                  ))
                )}

                {result.downstream_buffered_machines.length > 0 && (
                  <p className="text-xs text-slate-400">
                    Buffered by WIP:{' '}
                    <span className="font-mono text-emerald-300">
                      {result.downstream_buffered_machines.map((b) => b.machine_id).join(', ')}
                    </span>
                  </p>
                )}
              </div>
            </section>
          </div>

          {/* Recommendations & Assumptions */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <section className="glass-panel rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <PackageCheck className="h-4 w-4 text-cyan-400" />
                  Maintenance &amp; Recovery Recommendations
                </h3>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                  {result.spare_parts_required.procurement_urgency}
                </span>
              </div>
              <ul className="space-y-2 text-sm text-slate-200">
                {result.recommended_actions.map((action) => (
                  <li key={action} className="flex items-start gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 mt-2 shrink-0" />
                    <span>{action}</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-slate-400 pt-2 border-t border-slate-800">
                {result.estimated_recovery_note}
              </p>
            </section>

            <section className="glass-panel rounded-2xl p-5 space-y-3">
              <h3 className="text-base font-semibold text-white flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-slate-300" />
                Transparent Simulation Assumptions
              </h3>
              <ul className="space-y-2 text-xs text-slate-300">
                {result.assumptions.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-500 mt-1.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}

      {/* Persisted Simulation History */}
      {history.length > 0 && (
        <section className="glass-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-cyan-400" />
            <h3 className="text-base font-semibold text-white">
              Persisted Simulation History (MySQL)
            </h3>
          </div>
          <div className="divide-y divide-slate-800/80 text-xs">
            {history.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <span className="font-mono uppercase px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 mr-2">
                    {item.simulation_type}
                  </span>
                  <span className="font-mono text-cyan-300 mr-2">{item.machine_ids}</span>
                  <span className="text-slate-300">{item.summary_note}</span>
                </div>
                <div className="font-mono text-slate-400 shrink-0">
                  -{item.estimated_units_lost}u · {item.downtime_hours}h · {item.created_at}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
