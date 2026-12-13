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
import { History, Minus, Package, Plus, Truck } from 'lucide-react';
import { api } from '../api';
import type { InventoryItem, InventoryTransaction } from '../types';

interface InventoryPanelProps {
  inventory: InventoryItem[];
  onInventoryUpdated?: () => void;
}

export const InventoryPanel: React.FC<InventoryPanelProps> = ({
  inventory,
  onInventoryUpdated,
}) => {
  const [transactions, setTransactions] = useState<InventoryTransaction[]>([]);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string>('');

  const loadTransactions = () => {
    api
      .getInventoryTransactions()
      .then(setTransactions)
      .catch(() => {});
  };

  useEffect(() => {
    loadTransactions();
  }, []);

  async function adjustStock(part: InventoryItem, delta: number) {
    const nextStock = Math.max(0, part.stock + delta);
    setUpdatingId(part.part_id);
    setError('');
    try {
      await api.updateInventoryStock(
        part.part_id,
        nextStock,
        delta > 0 ? `Restocked +${delta} unit(s)` : `Issued ${Math.abs(delta)} unit(s)`
      );
      loadTransactions();
      onInventoryUpdated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stock update failed.');
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">
              Spare-Parts Stock vs. Safety Stock
            </h2>
            <p className="text-xs text-slate-400">
              Live comparison persisted in MySQL. Adjust stock below to test persistence across refreshes.
            </p>
          </div>
          <span className="text-xs font-mono text-cyan-300 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/25">
            {inventory.length} Tracked SKUs
          </span>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={inventory} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="part_id" stroke="#94a3b8" fontSize={12} />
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
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="stock" name="On-Hand Stock" fill="#38bdf8" radius={[6, 6, 0, 0]} />
              <Bar dataKey="safety_stock" name="Safety Stock" fill="#f59e0b" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="glass-panel rounded-2xl p-5 overflow-x-auto space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-cyan-400" />
            <h2 className="text-base font-semibold text-white">Inventory &amp; Supplier Matrix</h2>
          </div>
          {error && <span className="text-xs text-rose-400">{error}</span>}
        </div>

        <table className="w-full text-left border-collapse min-w-[760px]">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
              <th className="py-3 pr-4">Part ID</th>
              <th className="py-3 pr-4">Component</th>
              <th className="py-3 pr-4">Stock / Safety</th>
              <th className="py-3 pr-4">Adjust Stock</th>
              <th className="py-3 pr-4">Status</th>
              <th className="py-3 pr-4">Supplier</th>
              <th className="py-3 pr-4">Lead Time</th>
              <th className="py-3 text-right">Unit Cost</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 text-sm">
            {inventory.map((part) => {
              const statusStyle =
                part.stock_status === 'Critical Shortage'
                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                  : part.stock_status === 'Below Safety'
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                  : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';

              return (
                <tr key={part.part_id} className="hover:bg-slate-800/30 transition">
                  <td className="py-3.5 pr-4 font-mono text-xs text-cyan-300">{part.part_id}</td>
                  <td className="py-3.5 pr-4 font-medium text-white">{part.name}</td>
                  <td className="py-3.5 pr-4 font-mono text-xs text-slate-200">
                    {part.stock} / {part.safety_stock}
                  </td>
                  <td className="py-3.5 pr-4">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={updatingId === part.part_id || part.stock === 0}
                        onClick={() => adjustStock(part, -1)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 disabled:opacity-40"
                        title="Issue 1 unit"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={updatingId === part.part_id}
                        onClick={() => adjustStock(part, 1)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 disabled:opacity-40"
                        title="Restock 1 unit"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </td>
                  <td className="py-3.5 pr-4">
                    <span className={`text-[11px] px-2 py-0.5 rounded-full border ${statusStyle}`}>
                      {part.stock_status ?? 'Healthy'}
                    </span>
                  </td>
                  <td className="py-3.5 pr-4 text-xs text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Truck className="h-3.5 w-3.5 text-slate-500" />
                      {part.supplier}
                    </span>
                  </td>
                  <td className="py-3.5 pr-4 font-mono text-xs text-slate-300">
                    {part.lead_time_days} days
                  </td>
                  <td className="py-3.5 text-right font-mono text-xs text-slate-200">
                    ${part.unit_cost}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* Persisted Stock Transactions */}
      {transactions.length > 0 && (
        <section className="glass-panel rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-cyan-400" />
            <h2 className="text-base font-semibold text-white">
              Persisted Inventory Transactions (MySQL Audit Log)
            </h2>
          </div>
          <div className="divide-y divide-slate-800/80 text-xs">
            {transactions.slice(0, 8).map((tx) => (
              <div key={tx.id} className="py-2.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-cyan-300">{tx.part_id}</span>
                  <span className="text-slate-200">{tx.reason}</span>
                </div>
                <div className="flex items-center gap-4 font-mono">
                  <span className={tx.delta_qty >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                    {tx.delta_qty >= 0 ? `+${tx.delta_qty}` : tx.delta_qty}
                  </span>
                  <span className="text-slate-400">
                    {tx.previous_stock} → {tx.new_stock}
                  </span>
                  <span className="text-slate-500 hidden sm:inline">{tx.created_at}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
