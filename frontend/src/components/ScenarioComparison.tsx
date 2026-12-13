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
import { GitCompare, Play } from 'lucide-react';
import { api } from '../api';
import type { Machine, MultiSimulationResult } from '../types';

interface ScenarioComparisonProps {
  machines: Machine[];
}

interface ScenarioConfig {
  name: string;
  primaryMachineId: string;
  primaryHours: number;
  includeSecondMachine: boolean;
  secondMachineId: string;
  secondHours: number;
}

export const ScenarioComparison: React.FC<ScenarioComparisonProps> = ({ machines }) => {
  const [scenarioA, setScenarioA] = useState<ScenarioConfig>({
    name: 'Scenario A · M-103 8h Outage',
    primaryMachineId: 'M-103',
    primaryHours: 8,
    includeSecondMachine: false,
    secondMachineId: 'M-101',
    secondHours: 4,
  });

  const [scenarioB, setScenarioB] = useState<ScenarioConfig>({
    name: 'Scenario B · M-101 4h Outage',
    primaryMachineId: 'M-101',
    primaryHours: 4,
    includeSecondMachine: false,
    secondMachineId: 'M-103',
    secondHours: 8,
  });

  const [scenarioC, setScenarioC] = useState<ScenarioConfig>({
    name: 'Scenario C · Simultaneous M-101 + M-103',
    primaryMachineId: 'M-101',
    primaryHours: 4,
    includeSecondMachine: true,
    secondMachineId: 'M-103',
    secondHours: 8,
  });

  const [results, setResults] = useState<MultiSimulationResult[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const buildPayload = (cfg: ScenarioConfig) => {
    const failures = [{ machine_id: cfg.primaryMachineId, downtime_hours: cfg.primaryHours }];
    if (cfg.includeSecondMachine && cfg.secondMachineId !== cfg.primaryMachineId) {
      failures.push({ machine_id: cfg.secondMachineId, downtime_hours: cfg.secondHours });
    }
    return { name: cfg.name, failures };
  };

  async function runComparison() {
    setLoading(true);
    setError('');
    try {
      const res = await api.compareScenarios([
        buildPayload(scenarioA),
        buildPayload(scenarioB),
        buildPayload(scenarioC),
      ]);
      setResults(res.scenarios);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comparison failed.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (machines.length > 0) {
      runComparison();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [machines.length]);

  const renderConfigCard = (
    title: string,
    cfg: ScenarioConfig,
    setCfg: React.Dispatch<React.SetStateAction<ScenarioConfig>>
  ) => (
    <div className="rounded-xl bg-slate-900/75 border border-slate-800 p-4 space-y-3">
      <div className="text-xs font-mono text-cyan-300">{title}</div>
      <input
        type="text"
        value={cfg.name}
        onChange={(e) => setCfg({ ...cfg, name: e.target.value })}
        className="w-full rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-xs text-white"
      />
      <div className="grid grid-cols-2 gap-2">
        <select
          value={cfg.primaryMachineId}
          onChange={(e) => setCfg({ ...cfg, primaryMachineId: e.target.value })}
          className="rounded-lg bg-slate-950 border border-slate-800 px-2 py-1.5 text-xs text-white"
        >
          {machines.map((m) => (
            <option key={m.machine_id} value={m.machine_id}>
              {m.machine_id}
            </option>
          ))}
        </select>
        <input
          type="number"
          min={1}
          max={168}
          value={cfg.primaryHours}
          onChange={(e) => setCfg({ ...cfg, primaryHours: Math.max(1, Number(e.target.value)) })}
          className="rounded-lg bg-slate-950 border border-slate-800 px-2 py-1.5 text-xs font-mono text-white"
        />
      </div>

      <label className="inline-flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={cfg.includeSecondMachine}
          onChange={(e) => setCfg({ ...cfg, includeSecondMachine: e.target.checked })}
          className="rounded border-slate-700 bg-slate-900 text-sky-500"
        />
        Add Simultaneous 2nd Machine
      </label>

      {cfg.includeSecondMachine && (
        <div className="grid grid-cols-2 gap-2">
          <select
            value={cfg.secondMachineId}
            onChange={(e) => setCfg({ ...cfg, secondMachineId: e.target.value })}
            className="rounded-lg bg-slate-950 border border-slate-800 px-2 py-1.5 text-xs text-white"
          >
            {machines.map((m) => (
              <option key={m.machine_id} value={m.machine_id}>
                {m.machine_id}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            max={168}
            value={cfg.secondHours}
            onChange={(e) => setCfg({ ...cfg, secondHours: Math.max(1, Number(e.target.value)) })}
            className="rounded-lg bg-slate-950 border border-slate-800 px-2 py-1.5 text-xs font-mono text-white"
          />
        </div>
      )}
    </div>
  );

  const chartData = results.map((r) => ({
    name: r.name ?? r.failed_machine_ids.join('+'),
    'Direct Loss': r.direct_units_lost,
    'Cascade Loss': r.cascade_units_lost,
  }));

  return (
    <div className="space-y-6">
      {/* Scenario Builder */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <GitCompare className="h-4 w-4 text-cyan-400" />
              Multi-Scenario What-If Comparison
            </h2>
            <p className="text-xs text-slate-400">
              Compare single-machine outages against simultaneous multi-machine breakdown scenarios.
            </p>
          </div>
          <button
            type="button"
            onClick={runComparison}
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 hover:from-sky-400 hover:to-cyan-300 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 shadow-glow"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            {loading ? 'Simulating...' : 'Run All Scenarios'}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {renderConfigCard('SCENARIO 1', scenarioA, setScenarioA)}
          {renderConfigCard('SCENARIO 2', scenarioB, setScenarioB)}
          {renderConfigCard('SCENARIO 3', scenarioC, setScenarioC)}
        </div>

        {error && <p className="text-xs text-rose-400">{error}</p>}
      </section>

      {results.length > 0 && (
        <>
          {/* Comparison Chart */}
          <section className="glass-panel rounded-2xl p-5 space-y-3">
            <h3 className="text-base font-semibold text-white">
              Side-by-Side Production Loss Comparison (Units)
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1528',
                      borderColor: '#1e3a5f',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Direct Loss" stackId="a" fill="#f43f5e" />
                  <Bar dataKey="Cascade Loss" stackId="a" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Side-by-Side Detail Cards */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {results.map((res) => (
              <article key={res.name} className="glass-panel rounded-2xl p-5 space-y-3">
                <div>
                  <div className="text-xs font-mono text-cyan-300">
                    Failed: {res.failed_machine_ids.join(', ')}
                  </div>
                  <h4 className="text-sm font-semibold text-white mt-0.5">{res.name}</h4>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-2.5">
                    <div className="text-slate-400">Total Loss</div>
                    <div className="font-mono text-base font-semibold text-rose-300">
                      {res.total_units_lost} u
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-2.5">
                    <div className="text-slate-400">Est. Recovery</div>
                    <div className="font-mono text-base font-semibold text-cyan-300">
                      {res.estimated_recovery_hours}h
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-2.5">
                    <div className="text-slate-400">Downstream Hit</div>
                    <div className="font-mono text-sm font-semibold text-amber-300">
                      {res.downstream_affected_count} machine(s)
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-2.5">
                    <div className="text-slate-400">Part Shortage</div>
                    <div className="font-mono text-sm font-semibold text-white">
                      {res.total_part_shortage} unit(s)
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800 space-y-1">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">
                    Recommended Actions
                  </div>
                  <ul className="space-y-1 text-xs text-slate-300">
                    {res.recommended_actions.map((act) => (
                      <li key={act}>• {act}</li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </section>
        </>
      )}
    </div>
  );
};
