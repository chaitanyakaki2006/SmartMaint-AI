import React from 'react';
import {
  Activity,
  BarChart3,
  Bot,
  BrainCircuit,
  CalendarClock,
  Cpu,
  FlaskConical,
  GitCompare,
  LayoutDashboard,
  LifeBuoy,
  Package,
  Presentation,
  RefreshCw,
  Scale,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';

export type NavTab =
  | 'overview'
  | 'twin'
  | 'simulator'
  | 'strategy'
  | 'scenarios'
  | 'recovery'
  | 'demo'
  | 'inventory'
  | 'ml'
  | 'forecast'
  | 'maintenance'
  | 'assistant'
  | 'analytics';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  criticalCount: number;
  inventoryAlertCount: number;
  apiConnected: boolean;
  onRefresh: () => void;
  refreshing: boolean;
}

const NAV_ITEMS: { id: NavTab; label: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Executive Overview', subtitle: 'Plant KPIs & Alerts', icon: LayoutDashboard },
  { id: 'twin', label: 'Advanced Digital Twin', subtitle: 'Animated Flow & States', icon: Cpu },
  { id: 'simulator', label: 'What-If Simulator', subtitle: 'Breakdown & Cascade', icon: FlaskConical },
  { id: 'strategy', label: 'Maintenance Strategy', subtitle: 'Preventive vs. Reactive', icon: Scale },
  { id: 'scenarios', label: 'Scenario Comparison', subtitle: 'Multi-Failure Matrix', icon: GitCompare },
  { id: 'recovery', label: 'Recovery Intelligence', subtitle: 'Ranked Action Engine', icon: LifeBuoy },
  { id: 'demo', label: 'Demo Mode', subtitle: '9-Step Judge Walkthrough', icon: Presentation },
  { id: 'ml', label: 'ML Insights', subtitle: 'Metrics & SHAP Values', icon: BrainCircuit },
  { id: 'forecast', label: 'Demand Forecasting', subtitle: '7/15/30d & Reorder', icon: TrendingUp },
  { id: 'maintenance', label: 'Maintenance Planner', subtitle: 'Explainable Priorities', icon: CalendarClock },
  { id: 'inventory', label: 'Spare Parts & Stock', subtitle: 'SKUs & Safety Levels', icon: Package },
  { id: 'assistant', label: 'AI Assistant', subtitle: 'Grounded Ops Q&A', icon: Bot },
  { id: 'analytics', label: 'Analytics & Reports', subtitle: 'Trends & CSV Export', icon: BarChart3 },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  criticalCount,
  inventoryAlertCount,
  apiConnected,
  onRefresh,
  refreshing,
}) => {
  return (
    <aside className="w-full lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800/80 bg-[#080f1e]/95 flex flex-col justify-between">
      <div className="p-5">
        {/* Brand Identity */}
        <div className="flex items-center gap-3 pb-5 border-b border-slate-800/80">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-sky-500 to-cyan-400 flex items-center justify-center shadow-glow text-slate-950 font-bold">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold tracking-tight text-slate-100 text-base">
                SmartMaint AI
              </span>
              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                Twin
              </span>
            </div>
            <p className="text-xs text-slate-400">Industrial Control &amp; Simulation</p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="mt-5 grid grid-cols-2 lg:grid-cols-1 gap-2" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const badge =
              item.id === 'overview' && criticalCount > 0
                ? criticalCount
                : item.id === 'inventory' && inventoryAlertCount > 0
                ? inventoryAlertCount
                : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl text-left transition-all border ${
                  isActive
                    ? 'bg-sky-500/15 border-sky-400/40 text-white shadow-glow'
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-cyan-300' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{item.label}</div>
                    <div className="text-[11px] text-slate-400 truncate hidden sm:block">
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                {badge !== null && (
                  <span className="shrink-0 text-[11px] font-mono px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Telemetry & Sync */}
      <div className="p-5 border-t border-slate-800/80 space-y-3 hidden lg:block">
        <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Backend API</span>
            <span
              className={`inline-flex items-center gap-1.5 font-mono text-[11px] ${
                apiConnected ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  apiConnected ? 'bg-emerald-400' : 'bg-rose-400'
                }`}
              />
              {apiConnected ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Data Mode</span>
            <span className="font-mono text-[11px] text-cyan-300">SYNTHETIC DEMO</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800/80 hover:bg-slate-800 text-slate-200 border border-slate-700/80 transition disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Syncing Telemetry...' : 'Sync Plant Telemetry'}
        </button>

        <div className="flex items-start gap-2 text-[11px] text-slate-500 leading-relaxed">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-400/70" />
          <span>Demo scores use synthetic rules; not an operational safety system.</span>
        </div>
      </div>
    </aside>
  );
};
