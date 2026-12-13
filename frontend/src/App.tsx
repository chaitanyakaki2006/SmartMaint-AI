import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { api } from './api';
import { AIAssistant } from './components/AIAssistant';
import { AnalyticsReports } from './components/AnalyticsReports';
import { DemandForecasting } from './components/DemandForecasting';
import { DemoMode } from './components/DemoMode';
import { DigitalTwin } from './components/DigitalTwin';
import { ExecutiveDashboard } from './components/ExecutiveDashboard';
import { InventoryPanel } from './components/InventoryPanel';
import { MaintenancePlanner } from './components/MaintenancePlanner';
import { MaintenanceStrategy } from './components/MaintenanceStrategy';
import { MLInsights } from './components/MLInsights';
import { RecoveryIntelligence } from './components/RecoveryIntelligence';
import { ScenarioComparison } from './components/ScenarioComparison';
import { Sidebar, type NavTab } from './components/Sidebar';
import { WhatIfSimulator } from './components/WhatIfSimulator';
import type { DashboardResponse, InventoryItem, TwinResponse } from './types';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [twin, setTwin] = useState<TwinResponse | null>(null);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [selectedMachineId, setSelectedMachineId] = useState<string>('M-103');
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const loadAllData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');
    try {
      const [dashRes, twinRes, invRes] = await Promise.all([
        api.getDashboard(),
        api.getTwin(),
        api.getInventory(),
      ]);
      setDashboard(dashRes);
      setTwin(twinRes);
      setInventory(invRes);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message}. Ensure FastAPI backend is running on port 8000.`
          : 'Could not reach SmartMaint AI backend on port 8000.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAllData(false);
  }, [loadAllData]);

  const handleInspectMachine = (machineId: string) => {
    setSelectedMachineId(machineId);
    setActiveTab('twin');
  };

  const handleSimulateMachine = (machineId: string) => {
    setSelectedMachineId(machineId);
    setActiveTab('simulator');
  };

  const pageMeta: Record<NavTab, { title: string; subtitle: string }> = {
    overview: {
      title: 'Executive Command Center',
      subtitle: 'Real-time plant health, critical alerts, and spare-part readiness',
    },
    twin: {
      title: 'Factory Digital Twin',
      subtitle: 'Interactive 2D SVG topology with directed downstream dependencies',
    },
    simulator: {
      title: 'What-If Breakdown Simulator',
      subtitle: 'Simulate machine outages, buffer absorption, and inventory gaps',
    },
    strategy: {
      title: 'Preventive vs. Reactive Maintenance Strategy',
      subtitle: 'Compare planned maintenance ROI against unplanned breakdown costs',
    },
    scenarios: {
      title: 'Multi-Scenario What-If Comparison',
      subtitle: 'Side-by-side single and simultaneous multi-machine failure analysis',
    },
    recovery: {
      title: 'Intelligent Recovery Recommendation Engine',
      subtitle: 'Ranked recovery actions prioritized by criticality, dependencies, and stock',
    },
    demo: {
      title: 'Hackathon Guided Demonstration Mode',
      subtitle: 'Interactive 9-step walkthrough centered on M-103 Assembly Robot',
    },
    inventory: {
      title: 'Spare-Parts & Stock Intelligence',
      subtitle: 'SKU availability, safety stock thresholds, and supplier lead times',
    },
    ml: {
      title: 'ML Failure Prediction & SHAP Insights',
      subtitle: 'Held-out Random Forest evaluation metrics and local machine explanations',
    },
    forecast: {
      title: 'Spare-Parts Demand Forecasting',
      subtitle: '7, 15, and 30-day demand predictions with baseline vs. ML comparison',
    },
    maintenance: {
      title: 'Intelligent Maintenance Planner',
      subtitle: 'Explainable multi-factor priority ranking and technician scheduling',
    },
    assistant: {
      title: 'AI Operations Assistant',
      subtitle: 'Natural-language queries grounded in live plant telemetry and simulations',
    },
    analytics: {
      title: 'Analytics & Reports',
      subtitle: 'Sensor trends, production loss breakdown, and downloadable CSV exports',
    },
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#060c18] text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        criticalCount={dashboard?.summary.critical_machines ?? 0}
        inventoryAlertCount={dashboard?.summary.inventory_alerts ?? 0}
        apiConnected={!error && dashboard !== null}
        onRefresh={() => loadAllData(true)}
        refreshing={refreshing}
      />

      <main className="flex-1 min-w-0 p-5 md:p-7 lg:p-8 space-y-6">
        {/* Top Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-widest text-cyan-400">
              SmartMaint AI · Manufacturing Intelligence
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-white mt-1">
              {pageMeta[activeTab].title}
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">{pageMeta[activeTab].subtitle}</p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <span className="inline-flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              SYNTHETIC DEMO
            </span>
          </div>
        </header>

        {/* Error Banner */}
        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 text-rose-200 text-sm">
              <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-medium">Backend Connection Error</div>
                <p className="text-xs text-rose-300/90 mt-0.5">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => loadAllData(true)}
              className="px-3.5 py-2 rounded-lg text-xs font-medium bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 border border-rose-500/40 inline-flex items-center gap-1.5 self-start sm:self-auto"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Connection
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 animate-pulse">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-32 rounded-2xl bg-slate-900/80 border border-slate-800" />
            ))}
          </div>
        ) : (
          dashboard &&
          twin && (
            <>
              {activeTab === 'overview' && (
                <ExecutiveDashboard
                  dashboard={dashboard}
                  machines={twin.machines}
                  onInspectMachine={handleInspectMachine}
                  onSimulateMachine={handleSimulateMachine}
                />
              )}
              {activeTab === 'twin' && (
                <DigitalTwin
                  machines={twin.machines}
                  edges={twin.edges}
                  selectedMachineId={selectedMachineId}
                  onSelectMachine={setSelectedMachineId}
                  onSimulateMachine={handleSimulateMachine}
                />
              )}
              {activeTab === 'simulator' && (
                <WhatIfSimulator
                  machines={twin.machines}
                  selectedMachineId={selectedMachineId}
                  onSelectMachine={setSelectedMachineId}
                />
              )}
              {activeTab === 'strategy' && (
                <MaintenanceStrategy
                  machines={twin.machines}
                  selectedMachineId={selectedMachineId}
                  onSelectMachine={setSelectedMachineId}
                />
              )}
              {activeTab === 'scenarios' && <ScenarioComparison machines={twin.machines} />}
              {activeTab === 'recovery' && (
                <RecoveryIntelligence
                  machines={twin.machines}
                  selectedMachineId={selectedMachineId}
                  onSelectMachine={setSelectedMachineId}
                />
              )}
              {activeTab === 'demo' && <DemoMode />}
              {activeTab === 'inventory' && (
                <InventoryPanel
                  inventory={inventory}
                  onInventoryUpdated={() => loadAllData(true)}
                />
              )}
              {activeTab === 'ml' && <MLInsights />}
              {activeTab === 'forecast' && <DemandForecasting />}
              {activeTab === 'maintenance' && <MaintenancePlanner />}
              {activeTab === 'assistant' && <AIAssistant />}
              {activeTab === 'analytics' && <AnalyticsReports />}
            </>
          )
        )}

        <footer className="pt-4 border-t border-slate-800/70 text-[11px] text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            SmartMaint AI · Phase 1 Digital Twin &amp; What-If Simulator · Synthetic demonstration data
          </span>
          <span>Model scores are uncalibrated synthetic estimates, not safety-certified predictions.</span>
        </footer>
      </main>
    </div>
  );
}

export default App;
