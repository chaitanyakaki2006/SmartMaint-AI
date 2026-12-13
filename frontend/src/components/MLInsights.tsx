import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BrainCircuit, Info, Sparkles } from 'lucide-react';
import { api } from '../api';
import type { MLInsightsResponse } from '../types';

export const MLInsights: React.FC = () => {
  const [data, setData] = useState<MLInsightsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getMLInsights()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load ML insights'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="glass-panel rounded-2xl p-8 text-sm text-slate-400">Evaluating Random Forest model and computing SHAP values...</div>;
  }
  if (error || !data) {
    return <div className="glass-panel rounded-2xl p-6 text-sm text-rose-300">{error || 'No ML data available.'}</div>;
  }

  const { evaluation, machine_explanations } = data;
  const { metrics, confusion_matrix: cm } = evaluation;

  return (
    <div className="space-y-6">
      {/* Held-Out Metrics Row */}
      <section className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: 'Precision', val: `${(metrics.precision * 100).toFixed(1)}%` },
          { label: 'Recall', val: `${(metrics.recall * 100).toFixed(1)}%` },
          { label: 'F1 Score', val: `${(metrics.f1_score * 100).toFixed(1)}%` },
          { label: 'ROC-AUC', val: metrics.roc_auc.toFixed(3) },
          { label: 'Accuracy', val: `${(metrics.accuracy * 100).toFixed(1)}%` },
        ].map((item) => (
          <article key={item.label} className="glass-panel rounded-2xl p-4">
            <span className="text-[11px] uppercase tracking-wider text-slate-400">{item.label}</span>
            <div className="text-2xl font-mono font-semibold text-cyan-300 mt-2">{item.val}</div>
            <div className="text-[11px] text-slate-500 mt-1">
              Test split ({evaluation.test_samples} samples)
            </div>
          </article>
        ))}
      </section>

      {/* Confusion Matrix + Global Feature Importance */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <BrainCircuit className="h-4 w-4 text-cyan-400" />
              Held-Out Confusion Matrix
            </h2>
            <span className="text-xs font-mono text-slate-400">
              n = {evaluation.test_samples}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-xl bg-emerald-950/30 border border-emerald-500/30 p-4">
              <div className="text-xs text-emerald-300">True Negative (TN)</div>
              <div className="text-3xl font-mono font-semibold text-white mt-1">{cm.tn}</div>
              <div className="text-[11px] text-slate-400 mt-1">Actual Healthy · Pred Healthy</div>
            </div>
            <div className="rounded-xl bg-amber-950/25 border border-amber-500/30 p-4">
              <div className="text-xs text-amber-300">False Positive (FP)</div>
              <div className="text-3xl font-mono font-semibold text-white mt-1">{cm.fp}</div>
              <div className="text-[11px] text-slate-400 mt-1">Actual Healthy · Pred Failure</div>
            </div>
            <div className="rounded-xl bg-rose-950/25 border border-rose-500/30 p-4">
              <div className="text-xs text-rose-300">False Negative (FN)</div>
              <div className="text-3xl font-mono font-semibold text-white mt-1">{cm.fn}</div>
              <div className="text-[11px] text-slate-400 mt-1">Actual Failure · Pred Healthy</div>
            </div>
            <div className="rounded-xl bg-sky-950/35 border border-sky-500/35 p-4">
              <div className="text-xs text-sky-300">True Positive (TP)</div>
              <div className="text-3xl font-mono font-semibold text-white mt-1">{cm.tp}</div>
              <div className="text-[11px] text-slate-400 mt-1">Actual Failure · Pred Failure</div>
            </div>
          </div>

          <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3 flex items-start gap-2.5 text-xs text-slate-300">
            <Info className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
            <span>{evaluation.calibration_note}</span>
          </div>
        </section>

        <section className="glass-panel rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-white">Global Feature Importance</h2>
            <p className="text-xs text-slate-400">{evaluation.model_type}</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={evaluation.feature_importance}
                layout="vertical"
                margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis type="number" stroke="#94a3b8" fontSize={12} />
                <YAxis dataKey="feature" type="category" stroke="#cbd5e1" fontSize={11} width={135} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1528',
                    borderColor: '#1e3a5f',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="importance" name="Gini Importance" fill="#38bdf8" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Per-Machine SHAP Explanations */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-cyan-400" />
              SHAP Local Machine Explanations
            </h2>
            <p className="text-xs text-slate-400">
              Feature-level SHAP contributions pushing each machine&apos;s failure score above or below the model base value.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {machine_explanations.map((exp) => (
            <div
              key={exp.machine_id}
              className="rounded-xl bg-slate-900/75 border border-slate-800 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-mono text-xs text-cyan-300">{exp.machine_id}</span>
                  <h3 className="text-sm font-semibold text-white">{exp.name}</h3>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm font-semibold text-white">
                    {Math.round(exp.predicted_risk * 100)}% ({exp.risk_label})
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    Base: {exp.base_value.toFixed(3)}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {exp.contributions.map((c) => {
                  const isPos = c.shap_value >= 0;
                  const barWidth = Math.min(100, Math.max(6, Math.round(Math.abs(c.shap_value) * 260)));
                  return (
                    <div key={c.feature} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-300">
                          {c.feature}: <strong className="font-mono text-white">{c.value}</strong>
                        </span>
                        <span
                          className={`font-mono ${isPos ? 'text-rose-300' : 'text-emerald-300'}`}
                        >
                          {isPos ? '+' : ''}
                          {c.shap_value.toFixed(4)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${isPos ? 'bg-rose-500' : 'bg-emerald-500'}`}
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
