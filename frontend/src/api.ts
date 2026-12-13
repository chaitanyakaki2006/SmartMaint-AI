import type {
  AnalyticsResponse,
  AssistantResponse,
  DashboardResponse,
  ForecastsResponse,
  GuidedDemoResponse,
  InventoryItem,
  InventoryTransaction,
  MLInsightsResponse,
  MaintenanceRecordItem,
  MaintenanceScheduleResponse,
  MultiSimulationResult,
  RecoveryResponse,
  SimulationHistoryItem,
  SimulationRequest,
  SimulationResponse,
  StrategyComparisonResponse,
  TwinResponse,
} from './types';

const API_BASE = '/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (body?.detail) {
        detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
      }
    } catch {
      // keep default detail
    }
    throw new Error(detail);
  }

  return response.json() as Promise<T>;
}

export const api = {
  getDashboard: () => request<DashboardResponse>('/dashboard'),
  getTwin: () => request<TwinResponse>('/twin'),
  getInventory: () => request<InventoryItem[]>('/inventory'),
  runSimulation: (payload: SimulationRequest) =>
    request<SimulationResponse>('/simulate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMLInsights: () => request<MLInsightsResponse>('/ml/insights'),
  getForecasts: () => request<ForecastsResponse>('/forecast'),
  getMaintenanceSchedule: () => request<MaintenanceScheduleResponse>('/maintenance/schedule'),
  askAssistant: (question: string) =>
    request<AssistantResponse>('/assistant', {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),
  getAnalytics: () => request<AnalyticsResponse>('/analytics'),
  compareScenarios: (
    scenarios: { name: string; failures: { machine_id: string; downtime_hours: number }[] }[]
  ) =>
    request<{ scenarios: MultiSimulationResult[]; note: string }>('/scenarios/compare', {
      method: 'POST',
      body: JSON.stringify({ scenarios }),
    }),
  compareStrategy: (machine_id: string, reactive_downtime_hours: number) =>
    request<StrategyComparisonResponse>('/strategy/compare', {
      method: 'POST',
      body: JSON.stringify({ machine_id, reactive_downtime_hours }),
    }),
  getRecoveryRecommendations: (machine_id?: string, downtime_hours = 8) =>
    request<RecoveryResponse>(
      `/recovery/recommendations?downtime_hours=${downtime_hours}${
        machine_id ? `&machine_id=${encodeURIComponent(machine_id)}` : ''
      }`
    ),
  getGuidedDemo: () => request<GuidedDemoResponse>('/demo/guided'),
  updateInventoryStock: (part_id: string, stock: number, reason = 'Manual stock adjustment') =>
    request<InventoryItem>(`/inventory/${encodeURIComponent(part_id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ stock, reason }),
    }),
  getInventoryTransactions: () => request<InventoryTransaction[]>('/inventory/transactions'),
  getSimulationHistory: () => request<SimulationHistoryItem[]>('/simulations/history'),
  getEvents: () => request<MaintenanceRecordItem[]>('/events'),
  createMaintenanceRecord: (payload: {
    machine_id: string;
    event_type: string;
    severity: string;
    description: string;
    technician: string;
    status: string;
    downtime_hours: number;
  }) =>
    request<MaintenanceRecordItem>('/maintenance/records', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
