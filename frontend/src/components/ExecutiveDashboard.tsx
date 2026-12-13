import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  Gauge,
  PackageX,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import type { DashboardResponse, Machine } from '../types';

interface ExecutiveDashboardProps {
  dashboard: DashboardResponse;
  machines: Machine[];
  onInspectMachine: (machineId: string) => void;
  onSimulateMachine: (machineId: string) => void;
}

export const ExecutiveDashboard: React.FC<ExecutiveDashboardProps> = ({
  dashboard,
  machines,
  onInspectMachine,
  onSimulateMachine,
}) => {
  const { summary, alerts, inventory_shortages, recent_events } = dashboard;

  const riskBadgeClass =
    summary.production_risk_level === 'Elevated'
      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
      : summary.production_risk_level === 'Moderate'
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Machines Monitored
            </span>
            <Cpu className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <strong className="text-3xl font-semibold text-white">
              {summary.total_machines}
            </strong>
            <span className="text-xs text-slate-400 font-mono">2 Lines Active</span>
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs">
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
              {summary.healthy_machines} Healthy
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25">
              {summary.warning_machines} Warn
            </span>
            <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/25">
              {summary.critical_machines} Crit
            </span>
          </div>
        </article>

        <article className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Production Risk
            </span>
            <Gauge className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-3 flex items-center justify-between">
            <strong className="text-2xl font-semibold text-white">
              {summary.production_risk_level}
            </strong>
            <span className={`text-xs px-2.5 py-1 rounded-full border font-medium ${riskBadgeClass}`}>
              {Math.round(summary.average_failure_risk * 100)}% Avg Score
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-400">
            <span className="text-rose-300 font-mono">{summary.at_risk_units_per_hour} u/hr</span>{' '}
            at direct risk out of{' '}
            <span className="text-slate-200 font-mono">{summary.total_rated_units_per_hour} u/hr</span>
          </p>
        </article>

        <article className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Inventory Alerts
            </span>
            <PackageX className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <strong className="text-3xl font-semibold text-white">
              {summary.inventory_alerts}
            </strong>
            <span className="text-xs text-slate-400 font-mono">
              of {summary.total_skus} SKUs
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Parts currently below configured safety stock threshold.
          </p>
        </article>

        <article className="glass-panel rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Active Machine Alerts
            </span>
            <ShieldAlert className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <strong className="text-3xl font-semibold text-white">{alerts.length}</strong>
            <span className="text-xs text-slate-400 font-mono">RF Model Score</span>
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Machines flagged Medium/High risk from synthetic sensor model.
          </p>
        </article>
      </section>

      {/* Main 2-column grid: Machine Alerts + Inventory Shortages */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Critical & Warning Alerts */}
        <section className="xl:col-span-2 glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">
                Priority Machine Health &amp; Risk Alerts
              </h2>
              <p className="text-xs text-slate-400">
                Click a machine to inspect telemetry in the Digital Twin or launch a What-If simulation.
              </p>
            </div>
          </div>

          {alerts.length === 0 ? (
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-6 flex items-center gap-3 text-emerald-300 text-sm">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              All monitored machines are currently operating within nominal thresholds.
            </div>
          ) : (
            <div className="space-y-3">
              {alerts.map((alert) => {
                const isCrit = alert.severity === 'Critical';
                return (
                  <div
                    key={alert.id}
                    className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      isCrit
                        ? 'bg-rose-950/25 border-rose-500/35'
                        : 'bg-amber-950/20 border-amber-500/30'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <AlertTriangle
                        className={`h-5 w-5 shrink-0 mt-0.5 ${
                          isCrit ? 'text-rose-400' : 'text-amber-400'
                        }`}
                      />
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm text-white">{alert.title}</span>
                          <span
                            className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border ${
                              isCrit
                                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                            }`}
                          >
                            {alert.severity}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 mt-1 font-mono">{alert.detail}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onInspectMachine(alert.machine_id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
                      >
                        Inspect Twin
                      </button>
                      <button
                        type="button"
                        onClick={() => onSimulateMachine(alert.machine_id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white inline-flex items-center gap-1.5 transition"
                      >
                        Simulate
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Quick Machine Health Strip */}
          <div className="pt-2 border-t border-slate-800/80">
            <h3 className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-3">
              All Monitored Assets
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {machines.map((m) => {
                const dotClass =
                  m.health_status === 'Critical'
                    ? 'bg-rose-400'
                    : m.health_status === 'Warning'
                    ? 'bg-amber-400'
                    : 'bg-emerald-400';
                return (
                  <button
                    key={m.machine_id}
                    type="button"
                    onClick={() => onInspectMachine(m.machine_id)}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800 hover:border-sky-500/40 transition text-left"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${dotClass}`} />
                        <span className="font-mono text-xs text-cyan-300">{m.machine_id}</span>
                        <span className="text-sm font-medium text-slate-100">{m.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        {m.line} · {m.temperature}°C · {m.vibration} mm/s
                      </div>
                    </div>
                    <span className="text-xs font-mono text-slate-300">
                      {Math.round(m.failure_risk * 100)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Inventory Shortage Indicators */}
        <section className="glass-panel rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-white">Inventory Shortage Indicators</h2>
            <p className="text-xs text-slate-400">
              SKUs below safety stock requiring procurement attention.
            </p>
          </div>

          {inventory_shortages.length === 0 ? (
            <p className="text-sm text-emerald-300">All spare parts meet safety stock targets.</p>
          ) : (
            <div className="space-y-3">
              {inventory_shortages.map((item) => {
                const pct = Math.min(100, Math.round((item.stock / item.safety_stock) * 100));
                return (
                  <div
                    key={item.part_id}
                    className="rounded-xl bg-slate-900/75 border border-slate-800 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-mono text-xs text-cyan-300">{item.part_id}</span>
                        <div className="text-sm font-medium text-white">{item.name}</div>
                      </div>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                        -{item.shortage_vs_safety} vs safety
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-rose-500 to-amber-400 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>
                        Stock: <strong className="text-slate-200">{item.stock}</strong> /{' '}
                        {item.safety_stock} safety
                      </span>
                      <span>Lead: {item.lead_time_days}d</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Recent Maintenance & Operational Events */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-cyan-400" />
            <h2 className="text-base font-semibold text-white">
              Recent Maintenance &amp; Operational Events
            </h2>
          </div>
          <span className="text-xs text-slate-400 font-mono">{recent_events.length} logged</span>
        </div>

        <div className="divide-y divide-slate-800/80">
          {recent_events.map((evt) => {
            const sevStyle =
              evt.severity === 'Critical'
                ? 'text-rose-300 bg-rose-500/15 border-rose-500/30'
                : evt.severity === 'Warning'
                ? 'text-amber-300 bg-amber-500/15 border-amber-500/30'
                : 'text-sky-300 bg-sky-500/15 border-sky-500/30';
            return (
              <div
                key={evt.event_id}
                className="py-3 flex flex-col md:flex-row md:items-center justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${sevStyle}`}>
                      {evt.severity}
                    </span>
                    <span className="font-mono text-xs text-cyan-300">{evt.machine_id}</span>
                    <span className="text-sm font-medium text-slate-100">{evt.machine_name}</span>
                    <span className="text-xs text-slate-400">· {evt.event_type}</span>
                  </div>
                  <p className="text-xs text-slate-300">{evt.description}</p>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-400 shrink-0 font-mono">
                  <span>{evt.technician}</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {evt.timestamp}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
