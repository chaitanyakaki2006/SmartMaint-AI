import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PackageCheck, TrendingUp } from 'lucide-react';
import { api } from '../api';
import type { ForecastItem, ForecastsResponse } from '../types';

export const DemandForecasting: React.FC = () => {
  const [data, setData] = useState<ForecastsResponse | null>(null);
  const [selectedPartId, setSelectedPartId] = useState<string>('SNS-03');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getForecasts()
      .then((res) => {
        setData(res);
        if (res.items.length > 0) {
          setSelectedPartId(res.items[0].part_id);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load forecasts'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="glass-panel rounded-2xl p-8 text-sm text-slate-400">Training demand forecasters across 60-day history...</div>;
  }
  if (error || !data) {
    return <div className="glass-panel rounded-2xl p-6 text-sm text-rose-300">{error || 'No forecast data.'}</div>;
  }

  const selectedItem: ForecastItem =
    data.items.find((i) => i.part_id === selectedPartId) ?? data.items[0];

  return (
    <div className="space-y-6">
      {/* Summary KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <article className="glass-panel rounded-2xl p-4">
          <span className="text-xs uppercase tracking-wider text-slate-400">Tracked SKUs</span>
          <div className="text-2xl font-mono font-semibold text-white mt-2">
            {data.summary.total_skus}
          </div>
          <p className="text-xs text-slate-400 mt-1">7 / 15 / 30-day horizons</p>
        </article>
        <article className="glass-panel rounded-2xl p-4">
          <span className="text-xs uppercase tracking-wider text-slate-400">SKUs to Reorder</span>
          <div className="text-2xl font-mono font-semibold text-amber-300 mt-2">
            {data.summary.skus_needing_reorder}
          </div>
          <p className="text-xs text-slate-400 mt-1">Covers 30d forecast + safety</p>
        </article>
        <article className="glass-panel rounded-2xl p-4">
          <span className="text-xs uppercase tracking-wider text-slate-400">Shortage Risk SKUs</span>
          <div className="text-2xl font-mono font-semibold text-rose-300 mt-2">
            {data.summary.shortage_risk_skus}
          </div>
          <p className="text-xs text-slate-400 mt-1">Below reorder point or 15d demand</p>
        </article>
        <article className="glass-panel rounded-2xl p-4">
          <span className="text-xs uppercase tracking-wider text-slate-400">Recommended Spend</span>
          <div className="text-2xl font-mono font-semibold text-cyan-300 mt-2">
            ${data.summary.total_recommended_spend}
          </div>
          <p className="text-xs text-slate-400 mt-1">Estimated procurement budget</p>
        </article>
      </section>

      {/* Historical Consumption Chart + Model Comparison */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-cyan-400" />
              30-Day Historical Consumption · {selectedItem.part_id} ({selectedItem.name})
            </h2>
            <p className="text-xs text-slate-400">
              Selected model: <strong className="text-cyan-300">{selectedItem.model_comparison.selected_model}</strong>{' '}
              (Held-out MAE: ML {selectedItem.model_comparison.ml_mae} vs. Baseline{' '}
              {selectedItem.model_comparison.baseline_mae})
            </p>
          </div>
          <select
            value={selectedItem.part_id}
            onChange={(e) => setSelectedPartId(e.target.value)}
            className="rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs font-mono text-white"
          >
            {data.items.map((item) => (
              <option key={item.part_id} value={item.part_id}>
                {item.part_id} — {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={selectedItem.historical_consumption} margin={{ top: 10, right: 16, left: -15, bottom: 0 }}>
              <defs>
                <linearGradient id="consumeGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0b1528',
                  borderColor: '#1e3a5f',
                  borderRadius: '10px',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="consumed"
                name="Daily Units Consumed"
                stroke="#38bdf8"
                fill="url(#consumeGrad)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Forecast & Reorder Table */}
      <section className="glass-panel rounded-2xl p-5 overflow-x-auto space-y-3">
        <div className="flex items-center gap-2">
          <PackageCheck className="h-4 w-4 text-cyan-400" />
          <h2 className="text-base font-semibold text-white">
            7 / 15 / 30-Day Demand Forecast &amp; Reorder Matrix
          </h2>
        </div>

        <table className="w-full text-left border-collapse min-w-[820px]">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
              <th className="py-3 pr-3">Part</th>
              <th className="py-3 pr-3">Stock / Safety</th>
              <th className="py-3 pr-3">Reorder Pt</th>
              <th className="py-3 pr-3">7d / 15d / 30d</th>
              <th className="py-3 pr-3">Lead Time</th>
              <th className="py-3 pr-3">Rec. Order</th>
              <th className="py-3 pr-3">Model (MAE)</th>
              <th className="py-3">Shortage Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 text-xs">
            {data.items.map((item) => {
              const badge =
                item.shortage_prediction === 'Immediate Shortage Risk'
                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                  : item.shortage_prediction === 'Below Reorder Point'
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                  : item.shortage_prediction === 'Watch'
                  ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                  : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';

              return (
                <tr
                  key={item.part_id}
                  onClick={() => setSelectedPartId(item.part_id)}
                  className="hover:bg-slate-800/35 cursor-pointer transition"
                >
                  <td className="py-3.5 pr-3">
                    <div className="font-mono text-cyan-300">{item.part_id}</div>
                    <div className="text-slate-200 font-medium">{item.name}</div>
                  </td>
                  <td className="py-3.5 pr-3 font-mono text-slate-200">
                    {item.current_stock} / {item.safety_stock}
                  </td>
                  <td className="py-3.5 pr-3 font-mono text-slate-200">{item.reorder_point}</td>
                  <td className="py-3.5 pr-3 font-mono text-white">
                    {item.forecast_7d} / {item.forecast_15d} / {item.forecast_30d}
                  </td>
                  <td className="py-3.5 pr-3 font-mono text-slate-300">{item.lead_time_days}d</td>
                  <td className="py-3.5 pr-3 font-mono font-semibold text-cyan-300">
                    {item.recommended_procurement_qty} units (${item.estimated_procurement_cost})
                  </td>
                  <td className="py-3.5 pr-3 font-mono text-slate-400">
                    {item.model_comparison.selected_model} (
                    {Math.min(item.model_comparison.ml_mae, item.model_comparison.baseline_mae)})
                  </td>
                  <td className="py-3.5">
                    <span className={`px-2 py-0.5 rounded-full border text-[11px] ${badge}`}>
                      {item.shortage_prediction}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <p className="text-[11px] text-slate-400 pt-2">{data.note}</p>
      </section>
    </div>
  );
};
