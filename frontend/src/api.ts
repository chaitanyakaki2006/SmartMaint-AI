import type {
  AnalyticsResponse,
  AssistantResponse,
  DashboardResponse,
  ForecastsResponse,
  InventoryItem,
  MLInsightsResponse,
  MaintenanceScheduleResponse,
  SimulationRequest,
  SimulationResponse,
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
};
