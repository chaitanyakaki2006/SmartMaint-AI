import React, { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, History, UserCheck, Wrench } from 'lucide-react';
import { api } from '../api';
import type { MaintenanceRecordItem, MaintenanceScheduleResponse, MaintenanceTask } from '../types';

export const MaintenancePlanner: React.FC = () => {
  const [data, setData] = useState<MaintenanceScheduleResponse | null>(null);
  const [records, setRecords] = useState<MaintenanceRecordItem[]>([]);
  const [loggingId, setLoggingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = () => {
    Promise.all([api.getMaintenanceSchedule(), api.getEvents()])
      .then(([sched, evts]) => {
        setData(sched);
        setRecords(evts);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load schedule'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  async function handleLogCompletion(task: MaintenanceTask) {
    setLoggingId(task.machine_id);
    try {
      await api.createMaintenanceRecord({
        machine_id: task.machine_id,
        event_type: 'Preventive Service',
        severity: 'Info',
        description: `Completed ${task.priority_tier} maintenance task (${task.part_id} checked, ${task.estimated_repair_hours}h window).`,
        technician: task.assigned_technician,
        status: 'Completed',
        downtime_hours: task.estimated_repair_hours,
      });
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record maintenance');
    } finally {
      setLoggingId(null);
    }
  }

  if (loading) {
    return <div className="glass-panel rounded-2xl p-8 text-sm text-slate-400">Computing explainable maintenance priority schedule...</div>;
  }
  if (error || !data) {
    return <div className="glass-panel rounded-2xl p-6 text-sm text-rose-300">{error || 'No schedule data.'}</div>;
  }

  return (
    <div className="space-y-6">
      {/* Capacity & Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="glass-panel rounded-2xl p-4">
          <span className="text-xs uppercase tracking-wider text-slate-400">Scheduled Tasks</span>
          <div className="text-2xl font-mono font-semibold text-white mt-2">
            {data.summary.total_tasks}
          </div>
          <p className="text-xs text-slate-400 mt-1">All active factory assets</p>
        </article>
        <article className="glass-panel rounded-2xl p-4">
          <span className="text-xs uppercase tracking-wider text-slate-400">Immediate Priority</span>
          <div className="text-2xl font-mono font-semibold text-rose-300 mt-2">
            {data.summary.immediate_count}
          </div>
          <p className="text-xs text-slate-400 mt-1">Action within 24 hours</p>
        </article>
        <article className="glass-panel rounded-2xl p-4">
          <span className="text-xs uppercase tracking-wider text-slate-400">Estimated Workload</span>
          <div className="text-2xl font-mono font-semibold text-cyan-300 mt-2">
            {data.summary.total_estimated_hours} hrs
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Weekly capacity: {data.summary.weekly_technician_capacity_hours} hrs
          </p>
        </article>
        <article className="glass-panel rounded-2xl p-4">
          <span className="text-xs uppercase tracking-wider text-slate-400">Scoring Model</span>
          <div className="text-sm font-mono font-semibold text-slate-200 mt-2">
            5-Factor Weighted
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Risk {data.scoring_weights.failure_probability} · Crit {data.scoring_weights.criticality} · Impact {data.scoring_weights.production_impact}
          </p>
        </article>
      </section>

      {/* Ranked Maintenance Cards */}
      <section className="space-y-4">
        {data.schedule.map((task) => {
          const tierBadge =
            task.priority_tier === 'Immediate'
              ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
              : task.priority_tier === 'High'
              ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
              : task.priority_tier === 'Scheduled'
              ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';

          return (
            <article key={task.machine_id} className="glass-panel rounded-2xl p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-800">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center font-mono font-bold text-cyan-300 shrink-0">
                    #{task.rank}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs text-cyan-300">{task.machine_id}</span>
                      <h3 className="text-base font-semibold text-white">{task.name}</h3>
                      <span className={`text-[11px] font-mono px-2.5 py-0.5 rounded-full border ${tierBadge}`}>
                        {task.priority_tier}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {task.line} · {task.stage}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-5 text-xs">
                  <div>
                    <div className="text-slate-400">Priority Score</div>
                    <div className="text-xl font-mono font-semibold text-white">
                      {task.priority_score} <span className="text-xs text-slate-400">/ 100</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-slate-400 inline-flex items-center gap-1">
                      <CalendarClock className="h-3.5 w-3.5 text-cyan-400" />
                      {task.recommended_window}
                    </div>
                    <div className="text-slate-300 font-mono mt-0.5 inline-flex items-center gap-1.5 justify-end w-full">
                      <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                      {task.assigned_technician} ({task.estimated_repair_hours}h)
                    </div>
                  </div>
                </div>
              </div>

              {/* Explainability Reasons */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 space-y-2">
                  <div className="text-xs font-medium uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Wrench className="h-3.5 w-3.5 text-cyan-400" />
                    Why This Priority Was Assigned
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-200">
                    {task.explanations.map((reason) => (
                      <li key={reason} className="flex items-start gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400 shrink-0 mt-0.5" />
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-3.5 space-y-2 text-xs">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">
                    Score Breakdown
                  </div>
                  {Object.entries(task.score_breakdown).map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between">
                      <span className="text-slate-400 capitalize">
                        {k.replace('_pts', '').replace(/_/g, ' ')}
                      </span>
                      <span className="font-mono text-cyan-300">+{v}</span>
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={loggingId === task.machine_id}
                    onClick={() => handleLogCompletion(task)}
                    className="mt-2 w-full py-2 px-3 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/35 font-medium transition disabled:opacity-50"
                  >
                    {loggingId === task.machine_id ? 'Saving to MySQL...' : 'Log Completed Maintenance'}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Persisted Maintenance History */}
      {records.length > 0 && (
        <section className="glass-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-cyan-400" />
            <h2 className="text-base font-semibold text-white">
              Persisted Maintenance Records (MySQL)
            </h2>
          </div>
          <div className="divide-y divide-slate-800/80 text-xs">
            {records.slice(0, 8).map((rec) => (
              <div
                key={rec.event_id}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <span className="font-mono text-cyan-300 mr-2">{rec.event_id}</span>
                  <span className="font-mono text-slate-200 mr-2">{rec.machine_id}</span>
                  <span className="text-slate-300">{rec.description}</span>
                </div>
                <div className="font-mono text-slate-400 shrink-0">
                  {rec.technician} · {rec.status ?? rec.severity} · {rec.timestamp}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
