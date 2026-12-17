export interface SalesMetrics {
  total_leads: number | null;
  closed_won: number | null;
  closed_lost: number | null;
  pipeline_value: number | null;
  revenue_won: number | null;
  win_rate: number | null;
  marketing_spend: number | null;
  cost_per_lead: number | null;
  revenue_by_lead_source: Record<string, number>;
}

export interface DeliveryMetrics {
  active_projects: number | null;
  completed_projects: number | null;
  blocked_projects: number | null;
  on_time_completion_rate: number | null;
  average_delay_days: number | null;
  budget_variance: number | null;
  over_budget_projects: number | null;
  overdue_active_projects?: number | null;
  average_days_overdue?: number | null;
  delivery_load_by_team: Record<string, { active: number; completed: number }>;
}

export interface PeopleOpsMetrics {
  applications: number | null;
  offers_accepted: number | null;
  new_hires: number | null;
  exits: number | null;
  active_headcount: number | null;
  time_to_hire_days: number | null;
  offer_acceptance_days: number | null;
  attrition_rate: number | null;
  headcount_by_department: Record<string, number>;
}

export interface Insights {
  executive_summary: string;
  risks_and_anomalies: string[];
  recommended_actions: string[];
  data_quality_warnings: string[];
}

export interface DataQuality {
  sales: string[];
  delivery: string[];
  people_ops: string[];
}

export interface Run {
  id: string;
  created_at: string;
  period_label: string;
  period_start: string;
  period_end: string;
  metrics: {
    sales: SalesMetrics;
    delivery: DeliveryMetrics;
    people_ops: PeopleOpsMetrics;
  };
  insights: Insights;
  data_quality: DataQuality;
  model: string | null;
}
