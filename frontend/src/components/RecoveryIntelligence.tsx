import React, { useEffect, useState } from 'react';
import { CheckCircle2, LifeBuoy, Sparkles } from 'lucide-react';
import { api } from '../api';
import type { Machine, RecoveryResponse } from '../types';

interface RecoveryIntelligenceProps {
  machines: Machine[];
  selectedMachineId: string;
  onSelectMachine: (machineId: string) => void;
}

export const RecoveryIntelligence: React.FC<RecoveryIntelligenceProps> = ({
  machines,
  selectedMachineId,
  onSelectMachine,
}) => {
  const [downtimeHours, setDowntimeHours] = useState<number>(8);
  const [data, setData] = useState<RecoveryResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (machines.length === 0) return;
    setLoading(true);
    setError('');
    api
      .getRecoveryRecommendations(selectedMachineId, downtimeHours)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load recovery plan'))
      .finally(() => setLoading(false));
  }, [machines.length, selectedMachineId, downtimeHours]);

  return (
    <div className="space-y-6">
      {/* Focus Selector */}
      <section className="glass-panel rounded-2xl p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Focus Machine</span>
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
            <span className="text-xs font-medium text-slate-300">Outage Window (hours)</span>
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

        <div className="text-xs text-slate-400 font-mono">
          {loading ? 'Ranking recovery actions...' : 'Live Decision Engine'}
        </div>
      </section>

      {error && <div className="text-sm text-rose-400">{error}</div>}

      {data && (
        <section className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <LifeBuoy className="h-4 w-4 text-cyan-400" />
              Ranked Recovery Actions for {data.focus_machine_id} ({data.focus_machine_name})
            </h2>
            <span className="text-xs font-mono text-slate-400">
              {data.simulated_downtime_hours}h outage horizon
            </span>
          </div>

          <div className="space-y-4">
            {data.recommendations.map((rec) => {
              const badge =
                rec.priority_level === 'Immediate'
                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                  : rec.priority_level === 'High'
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                  : 'bg-sky-500/15 text-sky-300 border-sky-500/35';

              return (
                <article key={rec.rank} className="glass-panel rounded-2xl p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center font-mono font-bold text-cyan-300 shrink-0">
                        #{rec.rank}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-mono uppercase text-cyan-300">
                            {rec.category}
                          </span>
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${badge}`}>
                            {rec.priority_level}
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-white mt-0.5">
                          {rec.action_title}
                        </h3>
                      </div>
                    </div>

                    <div className="text-right font-mono text-xs shrink-0">
                      <div className="text-slate-400">Est. Downtime Reduction</div>
                      <div className="text-base font-semibold text-emerald-300">
                        -{rec.estimated_downtime_reduction_hours} hrs
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-800/80 text-xs">
                    <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3 space-y-1">
                      <div className="text-slate-400 font-medium flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                        Why Selected
                      </div>
                      <p className="text-slate-200 leading-relaxed">{rec.why_selected}</p>
                    </div>
                    <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3 space-y-1">
                      <div className="text-slate-400 font-medium flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        Expected Impact
                      </div>
                      <p className="text-slate-200 leading-relaxed">{rec.expected_impact}</p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <p className="text-xs text-slate-400">{data.note}</p>
        </section>
      )}
    </div>
  );
};
