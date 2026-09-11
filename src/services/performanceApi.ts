import {
  CommercialPerformanceOverview,
  CommercialPerformanceScorecard,
  DailyCommercialControlRoom,
  WeeklyBusinessReviewSummary,
  RootCauseDiagnosis,
  PerformanceCorrectiveAction,
  ManagementIntervention,
  ExecutiveAttentionItem,
  CommercialPerformanceHeatmap,
  PerformanceAnomalySignal,
  ForecastFeedbackSignal,
  PlanAmendmentRecommendation,
  AIPerformanceAdvisorBrief,
  CommercialPerformanceCycleRecord,
  PerformanceCycleStatus,
  InterventionEffectiveness,
} from '../types';

export async function fetchCommercialPerformanceOverview(params?: {
  period?: string;
}): Promise<CommercialPerformanceOverview> {
  const query = new URLSearchParams();
  if (params?.period) query.append('period', params.period);

  const res = await fetch(`/api/performance/overview?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load commercial performance overview');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchPerformanceScorecard(params?: {
  period?: string;
}): Promise<CommercialPerformanceScorecard> {
  const query = new URLSearchParams();
  if (params?.period) query.append('period', params.period);

  const res = await fetch(`/api/performance/scorecard?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load performance scorecard');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchDailyCommercialControlRoom(params?: {
  asOfDate?: string;
}): Promise<DailyCommercialControlRoom> {
  const query = new URLSearchParams();
  if (params?.asOfDate) query.append('asOfDate', params.asOfDate);

  const res = await fetch(`/api/performance/daily-control?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load daily commercial control room');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchWeeklyBusinessReview(params?: {
  cycleId?: string;
  period?: string;
}): Promise<WeeklyBusinessReviewSummary> {
  const query = new URLSearchParams();
  if (params?.cycleId) query.append('cycleId', params.cycleId);
  if (params?.period) query.append('period', params.period);

  const res = await fetch(`/api/performance/wbr?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load weekly business review');
  }
  const json = await res.json();
  return json.data;
}

export async function finalizeWeeklyBusinessReviewApi(reviewId: string): Promise<WeeklyBusinessReviewSummary> {
  const res = await fetch(`/api/performance/wbr/${reviewId}/finalize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to finalize weekly business review');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchRootCauses(params?: {
  period?: string;
}): Promise<RootCauseDiagnosis[]> {
  const query = new URLSearchParams();
  if (params?.period) query.append('period', params.period);

  const res = await fetch(`/api/performance/root-causes?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load root cause diagnoses');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchCorrectiveActions(): Promise<PerformanceCorrectiveAction[]> {
  const res = await fetch('/api/performance/actions');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load corrective actions');
  }
  const json = await res.json();
  return json.data;
}

export async function createCorrectiveActionApi(
  payload: Partial<PerformanceCorrectiveAction>,
  idempotencyKey?: string
): Promise<PerformanceCorrectiveAction> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idempotencyKey) headers['x-idempotency-key'] = idempotencyKey;

  const res = await fetch('/api/performance/actions', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to create corrective action');
  }
  const json = await res.json();
  return json.data;
}

export async function completeCorrectiveActionApi(
  actionId: string,
  outcomeMetrics: Record<string, any>,
  notes?: string
): Promise<PerformanceCorrectiveAction> {
  const res = await fetch(`/api/performance/actions/${actionId}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ outcomeMetrics, notes }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to complete corrective action');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchManagementInterventions(): Promise<ManagementIntervention[]> {
  const res = await fetch('/api/performance/interventions');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load management interventions');
  }
  const json = await res.json();
  return json.data;
}

export async function createManagementInterventionApi(
  payload: Partial<ManagementIntervention>,
  idempotencyKey?: string
): Promise<ManagementIntervention> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idempotencyKey) headers['x-idempotency-key'] = idempotencyKey;

  const res = await fetch('/api/performance/interventions', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to create management intervention');
  }
  const json = await res.json();
  return json.data;
}

export async function closeManagementInterventionApi(
  id: string,
  resultClassification: InterventionEffectiveness,
  resolutionNotes: string
): Promise<ManagementIntervention> {
  const res = await fetch(`/api/performance/interventions/${id}/close`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resultClassification, resolutionNotes }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to close management intervention');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchExecutiveAttentionQueue(): Promise<ExecutiveAttentionItem[]> {
  const res = await fetch('/api/performance/attention');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load executive attention queue');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchCommercialPerformanceHeatmap(params?: {
  period?: string;
}): Promise<CommercialPerformanceHeatmap> {
  const query = new URLSearchParams();
  if (params?.period) query.append('period', params.period);

  const res = await fetch(`/api/performance/heatmap?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load performance heatmap');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchPerformanceAnomalies(): Promise<PerformanceAnomalySignal[]> {
  const res = await fetch('/api/performance/anomalies');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load performance anomalies');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchForecastFeedbackSignal(params?: {
  period?: string;
}): Promise<ForecastFeedbackSignal> {
  const query = new URLSearchParams();
  if (params?.period) query.append('period', params.period);

  const res = await fetch(`/api/performance/forecast-feedback?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load forecast feedback signal');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchPlanAmendmentRecommendation(params?: {
  period?: string;
}): Promise<PlanAmendmentRecommendation> {
  const query = new URLSearchParams();
  if (params?.period) query.append('period', params.period);

  const res = await fetch(`/api/performance/amendment-recommendation?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load amendment recommendation');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchAIPerformanceAdvisorBrief(params?: {
  period?: string;
}): Promise<AIPerformanceAdvisorBrief> {
  const query = new URLSearchParams();
  if (params?.period) query.append('period', params.period);

  const res = await fetch(`/api/performance/ai-advisor?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load AI performance advisor brief');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchPerformanceCycles(): Promise<CommercialPerformanceCycleRecord[]> {
  const res = await fetch('/api/performance/cycles');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load performance cycles');
  }
  const json = await res.json();
  return json.data;
}

export async function transitionPerformanceCycleStatusApi(
  cycleId: string,
  targetStatus: PerformanceCycleStatus,
  reason?: string
): Promise<CommercialPerformanceCycleRecord> {
  const res = await fetch(`/api/performance/cycles/${cycleId}/transition`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ targetStatus, reason }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to transition performance cycle status');
  }
  const json = await res.json();
  return json.data;
}
