export interface InventoryItem {
  part_id: string;
  name: string;
  stock: number;
  safety_stock: number;
  min_stock: number;
  lead_time_days: number;
  unit_cost: number;
  supplier: string;
  criticality: string;
  shortage_vs_safety?: number;
  stock_status?: string;
}

export interface Machine {
  machine_id: string;
  name: string;
  line: string;
  stage: string;
  machine_type: string;
  temperature: number;
  vibration: number;
  pressure: number;
  operating_hours: number;
  previous_failures: number;
  maintenance_interval_hours: number;
  last_maintenance: string;
  criticality: number;
  units_per_hour: number;
  part_id: string;
  part_qty_per_repair: number;
  position: { x: number; y: number };
  failure_risk: number;
  risk_label: 'High' | 'Medium' | 'Low';
  health_status: 'Critical' | 'Warning' | 'Healthy';
  upstream_ids: string[];
  downstream_ids: string[];
  utilization_pct?: number;
  required_part: InventoryItem | null;
}

export interface DependencyEdge {
  source: string;
  target: string;
  flow_label: string;
  buffer_hours: number;
  impact_factor: number;
}

export interface TwinResponse {
  machines: Machine[];
  edges: DependencyEdge[];
  lines: string[];
  note: string;
}

export interface MaintenanceEvent {
  event_id: string;
  timestamp: string;
  machine_id: string;
  machine_name: string;
  event_type: string;
  severity: 'Critical' | 'Warning' | 'Info';
  description: string;
  technician: string;
}

export interface DashboardAlert {
  id: string;
  machine_id: string;
  title: string;
  severity: 'Critical' | 'Warning' | 'Healthy';
  detail: string;
}

export interface DashboardResponse {
  summary: {
    total_machines: number;
    healthy_machines: number;
    warning_machines: number;
    critical_machines: number;
    inventory_alerts: number;
    total_skus: number;
    average_failure_risk: number;
    production_risk_level: string;
    total_rated_units_per_hour: number;
    at_risk_units_per_hour: number;
  };
  alerts: DashboardAlert[];
  inventory_shortages: InventoryItem[];
  recent_events: MaintenanceEvent[];
  disclaimer: string;
}

export interface SimulationRequest {
  machine_id: string;
  failure_day: number;
  downtime_hours: number;
  stock_override?: number | null;
}

export interface AffectedMachine {
  machine_id: string;
  name: string;
  line: string;
  stage: string;
  hop?: number;
  cumulative_buffer_hours?: number;
  impact_factor?: number;
  effective_downtime_hours: number;
  estimated_units_lost: number;
  status?: 'Disrupted' | 'Buffered';
}

export interface SimulationResponse {
  scenario: {
    machine_id: string;
    failure_day: number;
    downtime_hours: number;
    stock_override: number | null;
  };
  machine: string;
  directly_affected_machine: AffectedMachine;
  downstream_affected_machines: AffectedMachine[];
  downstream_buffered_machines: AffectedMachine[];
  disrupted_stages: string[];
  estimated_production_units_lost: number;
  direct_units_lost: number;
  cascade_units_lost: number;
  normal_vs_simulated: {
    comparison_window_hours: number;
    normal_output_units: number;
    simulated_output_units: number;
    units_lost: number;
    throughput_retained_pct: number;
    normal_active_machines: number;
    simulated_disrupted_machines: number;
  };
  spare_parts_required: {
    part_id: string;
    part_name: string;
    required_qty: number;
    available_stock: number;
    actual_inventory_stock: number;
    shortage_qty: number;
    safety_stock: number;
    lead_time_days: number;
    inventory_status: string;
    procurement_urgency: string;
  };
  estimated_recovery_note: string;
  priority_score: number;
  recommended_actions: string[];
  assumptions: string[];
}

export interface MLInsightsResponse {
  evaluation: {
    model_type: string;
    dataset_size: number;
    train_samples: number;
    test_samples: number;
    positive_rate: number;
    metrics: {
      accuracy: number;
      precision: number;
      recall: number;
      f1_score: number;
      roc_auc: number;
    };
    confusion_matrix: {
      tn: number;
      fp: number;
      fn: number;
      tp: number;
    };
    feature_importance: { feature: string; importance: number }[];
    calibration_note: string;
  };
  machine_explanations: {
    machine_id: string;
    name: string;
    line: string;
    predicted_risk: number;
    risk_label: 'High' | 'Medium' | 'Low';
    base_value: number;
    contributions: {
      feature: string;
      value: number;
      shap_value: number;
      direction: 'increases_risk' | 'reduces_risk';
    }[];
  }[];
}

export interface ForecastItem {
  part_id: string;
  name: string;
  supplier: string;
  criticality: string;
  linked_machines: string[];
  current_stock: number;
  safety_stock: number;
  min_stock: number;
  lead_time_days: number;
  unit_cost: number;
  avg_daily_demand: number;
  reorder_point: number;
  recommended_procurement_qty: number;
  estimated_procurement_cost: number;
  shortage_prediction: string;
  forecast_7d: number;
  forecast_15d: number;
  forecast_30d: number;
  model_comparison: {
    selected_model: string;
    baseline_mae: number;
    ml_mae: number;
    horizons: {
      d7: { ml: number; baseline: number };
      d15: { ml: number; baseline: number };
      d30: { ml: number; baseline: number };
    };
  };
  historical_consumption: { day: number; label: string; consumed: number }[];
  total_30d_historical: number;
}

export interface ForecastsResponse {
  items: ForecastItem[];
  summary: {
    total_skus: number;
    skus_needing_reorder: number;
    shortage_risk_skus: number;
    total_recommended_spend: number;
  };
  note: string;
}

export interface MaintenanceTask {
  rank: number;
  machine_id: string;
  name: string;
  line: string;
  stage: string;
  priority_score: number;
  priority_tier: 'Immediate' | 'High' | 'Scheduled' | 'Monitor';
  recommended_window: string;
  estimated_repair_hours: number;
  assigned_technician: string;
  failure_probability: number;
  criticality: number;
  downstream_exposure_count: number;
  total_hourly_impact_units: number;
  part_id: string;
  spare_part_status: string;
  score_breakdown: Record<string, number>;
  explanations: string[];
}

export interface MaintenanceScheduleResponse {
  schedule: MaintenanceTask[];
  summary: {
    total_tasks: number;
    immediate_count: number;
    high_count: number;
    total_estimated_hours: number;
    weekly_technician_capacity_hours: number;
  };
  scoring_weights: Record<string, string>;
}

export interface AssistantResponse {
  question: string;
  intent: string;
  answer: string;
  data_sources: string[];
  supporting_metrics: Record<string, unknown>;
  suggested_followups: string[];
}

export interface AnalyticsResponse {
  risk_distribution: { tier: string; count: number }[];
  sensor_trends: Record<string, string | number>[];
  parts_consumption: {
    part_id: string;
    name: string;
    historical_30d: number;
    forecast_30d: number;
    current_stock: number;
    reorder_point: number;
  }[];
  production_loss_analysis: {
    machine_id: string;
    name: string;
    direct_loss: number;
    cascade_loss: number;
    total_loss: number;
  }[];
  maintenance_performance: {
    events_logged: number;
    scheduled_hours: number;
    weekly_capacity_hours: number;
    immediate_tasks: number;
  };
  note: string;
}

export interface MultiSimulationResult {
  name?: string;
  failed_machine_ids: string[];
  disrupted_machines: {
    machine_id: string;
    name: string;
    line: string;
    stage: string;
    impact_type: 'Direct Failure' | 'Downstream Cascade';
    effective_downtime_hours: number;
    estimated_units_lost: number;
  }[];
  downstream_affected_count: number;
  disrupted_stages: string[];
  direct_units_lost: number;
  cascade_units_lost: number;
  total_units_lost: number;
  max_direct_downtime_hours: number;
  estimated_recovery_hours: number;
  spare_parts_summary: {
    part_id: string;
    part_name: string;
    required_qty: number;
    available_stock: number;
    shortage_qty: number;
  }[];
  total_part_shortage: number;
  recommended_actions: string[];
}

export interface StrategyComparisonResponse {
  machine_id: string;
  machine_name: string;
  line: string;
  preventive: {
    planned_downtime_hours: number;
    downstream_disrupted_count: number;
    estimated_units_lost: number;
    spare_parts_used: number;
    parts_cost_usd: number;
    labor_cost_usd: number;
    production_loss_cost_usd: number;
    estimated_total_cost_usd: number;
  };
  reactive: {
    emergency_downtime_hours: number;
    downstream_disrupted_count: number;
    estimated_units_lost: number;
    spare_parts_used: number;
    parts_shortage: number;
    parts_cost_usd: number;
    labor_cost_usd: number;
    production_loss_cost_usd: number;
    estimated_total_cost_usd: number;
  };
  comparison: {
    estimated_cost_savings_usd: number;
    downtime_saved_hours: number;
    production_units_saved: number;
    cost_reduction_pct: number;
  };
  assumptions: string[];
}

export interface RecoveryRecommendation {
  rank: number;
  category: string;
  action_title: string;
  target_machine_id: string;
  priority_level: string;
  why_selected: string;
  expected_impact: string;
  estimated_downtime_reduction_hours: number;
}

export interface RecoveryResponse {
  focus_machine_id: string;
  focus_machine_name: string;
  simulated_downtime_hours: number;
  recommendations: RecoveryRecommendation[];
  note: string;
}

export interface DemoStep {
  step: number;
  title: string;
  phase_tag: string;
  visual_state: 'normal' | 'warning' | 'failure' | 'cascade' | 'recovering' | 'recovered';
  highlighted_machines: string[];
  narrative: string;
  metrics: { label: string; value: string }[];
}

export interface GuidedDemoResponse {
  primary_machine_id: string;
  total_steps: number;
  steps: DemoStep[];
  note: string;
}

export interface InventoryTransaction {
  id: number;
  part_id: string;
  delta_qty: number;
  previous_stock: number;
  new_stock: number;
  reason: string;
  reference_id: string | null;
  created_at: string;
}

export interface SimulationHistoryItem {
  id: number;
  simulation_type: string;
  machine_ids: string;
  downtime_hours: number;
  estimated_units_lost: number;
  shortage_qty: number;
  estimated_cost_savings_usd: number | null;
  summary_note: string;
  created_at: string;
}

export interface MaintenanceRecordItem {
  event_id: string;
  timestamp: string;
  machine_id: string;
  machine_name: string;
  event_type: string;
  severity: string;
  description: string;
  technician: string;
  status?: string;
  downtime_hours?: number;
}
