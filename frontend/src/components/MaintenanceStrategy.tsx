import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DollarSign, Info, Play, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import type { Machine, StrategyComparisonResponse } from '../types';

interface MaintenanceStrategyProps {
  machines: Machine[];
  selectedMachineId: string;
  onSelectMachine: (machineId: string) => void;
}

export const MaintenanceStrategy: React.FC<MaintenanceStrategyProps> = ({
  machines,
  selectedMachineId,
  onSelectMachine,
}) => {
  const [downtimeHours, setDowntimeHours] = useState<number>(8);
  const [data, setData] = useState<StrategyComparisonResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  async function runComparison(machineId = selectedMachineId, hours = downtimeHours) {
    setLoading(true);
    setError('');
    try {
      const res = await api.compareStrategy(machineId, hours);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Strategy comparison failed.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (machines.length > 0) {
      runComparison(selectedMachineId, downtimeHours);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMachineId]);

  const chartData = data
    ? [
        {
          metric: 'Parts ($)',
          Preventive: data.preventive.parts_cost_usd,
          Reactive: data.reactive.parts_cost_usd,
        },
        {
          metric: 'Labor ($)',
          Preventive: data.preventive.labor_cost_usd,
          Reactive: data.reactive.labor_cost_usd,
        },
        {
          metric: 'Prod Loss ($)',
          Preventive: data.preventive.production_loss_cost_usd,
          Reactive: data.reactive.production_loss_cost_usd,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Controls */}
      <section className="glass-panel rounded-2xl p-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Target Machine</span>
            <select
              value={selectedMachineId}
              onChange={(e) => onSelectMachine(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2.5 text-sm text-white"
            >
              {machines.map((m) => (
                <option key={m.machine_id} value={m.machine_id}>
                  {m.machine_id} — {m.name} ({m.line})
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">
              Reactive Breakdown Duration (hours)
            </span>
            <input
              type="number"
              min={1}
              max={168}
              value={downtimeHours}
              onChange={(e) => setDowntimeHours(Math.max(1, Math.min(168, Number(e.target.value))))}
              className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3 py-2.5 text-sm font-mono text-white"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={() => runComparison()}
          disabled={loading}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 hover:from-sky-400 hover:to-cyan-300 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 transition shadow-glow"
        >
          <Play className="h-4 w-4 fill-current" />
          {loading ? 'Comparing...' : 'Compare Strategies'}
        </button>
      </section>

      {error && <div className="text-sm text-rose-400">{error}</div>}

      {data && (
        <>
          {/* Savings Summary Banner */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <article className="glass-panel rounded-2xl p-5 border-emerald-500/30">
              <div className="text-xs uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <DollarSign className="h-4 w-4" />
                Estimated Cost Savings
              </div>
              <div className="text-3xl font-mono font-semibold text-white mt-2">
                ${data.comparison.estimated_cost_savings_usd}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {data.comparison.cost_reduction_pct}% simulated reduction vs. reactive
              </p>
            </article>

            <article className="glass-panel rounded-2xl p-5">
              <div className="text-xs uppercase tracking-wider text-cyan-300">Downtime Avoided</div>
              <div className="text-3xl font-mono font-semibold text-white mt-2">
                {data.comparison.downtime_saved_hours} hrs
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Planned {data.preventive.planned_downtime_hours}h vs. Emergency{' '}
                {data.reactive.emergency_downtime_hours}h
              </p>
            </article>

            <article className="glass-panel rounded-2xl p-5">
              <div className="text-xs uppercase tracking-wider text-sky-300">Units Saved</div>
              <div className="text-3xl font-mono font-semibold text-white mt-2">
                {data.comparison.production_units_saved} units
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Avoids {data.reactive.downstream_disrupted_count} downstream cascade outage(s)
              </p>
            </article>
          </section>

          {/* Side-by-Side Strategy Cards + Cost Chart */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <article className="glass-panel rounded-2xl p-5 space-y-3 border-emerald-500/30">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-emerald-300">Preventive Maintenance</h3>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                  PLANNED
                </span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Planned Downtime</span>
                  <span className="font-mono text-white">{data.preventive.planned_downtime_hours} hrs</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Downstream Disrupted</span>
                  <span className="font-mono text-emerald-300">{data.preventive.downstream_disrupted_count}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Production Units Lost</span>
                  <span className="font-mono text-white">{data.preventive.estimated_units_lost}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Spare Parts Used</span>
                  <span className="font-mono text-white">{data.preventive.spare_parts_used} unit(s)</span>
                </div>
                <div className="flex justify-between pt-2 text-sm font-semibold">
                  <span className="text-slate-200">Estimated Total Cost</span>
                  <span className="font-mono text-emerald-300">
                    ${data.preventive.estimated_total_cost_usd}
                  </span>
                </div>
              </div>
            </article>

            <article className="glass-panel rounded-2xl p-5 space-y-3 border-rose-500/30">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-rose-300">Reactive Breakdown</h3>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-rose-500/15 text-rose-300">
                  UNPLANNED
                </span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Emergency Downtime</span>
                  <span className="font-mono text-white">{data.reactive.emergency_downtime_hours} hrs</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Downstream Disrupted</span>
                  <span className="font-mono text-rose-300">{data.reactive.downstream_disrupted_count}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Production Units Lost</span>
                  <span className="font-mono text-rose-300">{data.reactive.estimated_units_lost}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Spare Parts Used (Shortage)</span>
                  <span className="font-mono text-white">
                    {data.reactive.spare_parts_used} ({data.reactive.parts_shortage} short)
                  </span>
                </div>
                <div className="flex justify-between pt-2 text-sm font-semibold">
                  <span className="text-slate-200">Estimated Total Cost</span>
                  <span className="font-mono text-rose-300">
                    ${data.reactive.estimated_total_cost_usd}
                  </span>
                </div>
              </div>
            </article>

            <section className="glass-panel rounded-2xl p-5 space-y-3">
              <h3 className="text-base font-semibold text-white">Cost Breakdown ($)</h3>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="metric" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0b1528',
                        borderColor: '#1e3a5f',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="Preventive" fill="#10b981" radius={[5, 5, 0, 0]} />
                    <Bar dataKey="Reactive" fill="#f43f5e" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Transparent Assumptions */}
          <section className="glass-panel rounded-2xl p-5 space-y-2">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-cyan-400" />
              Simulation Cost &amp; Strategy Assumptions
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-300">
              {data.assumptions.map((a) => (
                <li key={a} className="flex items-start gap-2">
                  <Info className="h-3.5 w-3.5 text-slate-500 shrink-0 mt-0.5" />
                  <span>{a}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
};
