import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Download } from 'lucide-react';
import { api } from '../api';
import type { AnalyticsResponse } from '../types';

export const AnalyticsReports: React.FC = () => {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getAnalytics()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load analytics'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="glass-panel rounded-2xl p-8 text-sm text-slate-400">Aggregating plant analytics and report datasets...</div>;
  }
  if (error || !data) {
    return <div className="glass-panel rounded-2xl p-6 text-sm text-rose-300">{error || 'No analytics data.'}</div>;
  }

  return (
    <div className="space-y-6">
      {/* Downloadable CSV Reports Bar */}
      <section className="glass-panel rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-cyan-400" />
            Exportable Operational Reports (CSV)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Download live machine telemetry, demand forecasts, or prioritized maintenance schedules.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'machines', label: 'Machines & Risk CSV' },
            { id: 'forecasts', label: 'Demand Forecasts CSV' },
            { id: 'maintenance', label: 'Maintenance Plan CSV' },
          ].map((rep) => (
            <a
              key={rep.id}
              href={`/api/reports/export/${rep.id}`}
              download
              className="px-3.5 py-2 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 inline-flex items-center gap-1.5 transition"
            >
              <Download className="h-3.5 w-3.5" />
              {rep.label}
            </a>
          ))}
        </div>
      </section>

      {/* Row 1: Risk Distribution + Production Loss Analysis */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="glass-panel rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-white">Failure-Risk Distribution</h3>
            <p className="text-xs text-slate-400">Machine count by synthetic RF model risk tier.</p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.risk_distribution} margin={{ top: 10, right: 16, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="tier" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1528',
                    borderColor: '#1e3a5f',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Machines" fill="#38bdf8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="glass-panel rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-white">
              8-Hour Outage Production Loss Analysis
            </h3>
            <p className="text-xs text-slate-400">
              Direct vs. downstream cascade units lost per machine for a reference 8h stop.
            </p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.production_loss_analysis} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="machine_id" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1528',
                    borderColor: '#1e3a5f',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="direct_loss" name="Direct Loss" stackId="a" fill="#f43f5e" />
                <Bar dataKey="cascade_loss" name="Cascade Loss" stackId="a" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Row 2: 14-Day Sensor Temperature Trends + Spare Parts Consumption vs Forecast */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="glass-panel rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-white">14-Day Temperature Trends (°C)</h3>
            <p className="text-xs text-slate-400">Synthetic daily thermal profile across M-101 to M-104.</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.sensor_trends} margin={{ top: 10, right: 16, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="day" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} domain={[55, 100]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1528',
                    borderColor: '#1e3a5f',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line type="monotone" dataKey="M-101_temp" name="M-101 CNC" stroke="#10b981" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="M-102_temp" name="M-102 Press" stroke="#f59e0b" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="M-103_temp" name="M-103 Robot" stroke="#f43f5e" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="M-104_temp" name="M-104 Conveyor" stroke="#38bdf8" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="glass-panel rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-white">
              Spare-Parts 30d Consumption vs. Forecast
            </h3>
            <p className="text-xs text-slate-400">
              Historical 30-day usage compared against next 30-day demand forecast.
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.parts_consumption} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="part_id" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1528',
                    borderColor: '#1e3a5f',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="historical_30d" name="Past 30d Consumed" fill="#64748b" radius={[6, 6, 0, 0]} />
                <Bar dataKey="forecast_30d" name="Next 30d Forecast" fill="#22d3ee" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <p className="text-xs text-slate-400">{data.note}</p>
    </div>
  );
};
