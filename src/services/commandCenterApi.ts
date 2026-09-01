import {
  ExecutiveCommandCenterOverview,
  CommercialHealthScore,
  ExecutiveKPIScorecard,
  ExecutiveRevenueOutlook,
  ExecutiveRiskMatrix,
  PrioritizedExecutiveAction,
  AIExecutiveCommandBrief,
  ExecutiveSnapshot,
  ExecutiveSnapshotComparison,
  ExecutiveTerritoryProductSummary,
  ForecastPeriodType,
} from '../types';

export async function fetchExecutiveCommandCenter(params?: {
  period?: ForecastPeriodType;
  customStart?: string;
  customEnd?: string;
}): Promise<ExecutiveCommandCenterOverview> {
  const query = new URLSearchParams();
  if (params?.period) query.append('period', params.period);
  if (params?.customStart) query.append('customStart', params.customStart);
  if (params?.customEnd) query.append('customEnd', params.customEnd);

  const res = await fetch(`/api/command-center/overview?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load executive command center overview');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchCommercialHealth(period?: ForecastPeriodType): Promise<CommercialHealthScore> {
  const query = period ? `?period=${period}` : '';
  const res = await fetch(`/api/command-center/health${query}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load commercial health score');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchExecutiveKPIs(period?: ForecastPeriodType): Promise<ExecutiveKPIScorecard> {
  const query = period ? `?period=${period}` : '';
  const res = await fetch(`/api/command-center/kpis${query}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load executive KPIs');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchExecutiveRevenueOutlook(params?: {
  period?: ForecastPeriodType;
  customStart?: string;
  customEnd?: string;
}): Promise<ExecutiveRevenueOutlook> {
  const query = new URLSearchParams();
  if (params?.period) query.append('period', params.period);
  if (params?.customStart) query.append('customStart', params.customStart);
  if (params?.customEnd) query.append('customEnd', params.customEnd);

  const res = await fetch(`/api/command-center/revenue-outlook?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load executive revenue outlook');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchExecutiveRisks(filters?: {
  category?: string;
  severity?: string;
}): Promise<ExecutiveRiskMatrix> {
  const query = new URLSearchParams();
  if (filters?.category) query.append('category', filters.category);
  if (filters?.severity) query.append('severity', filters.severity);

  const res = await fetch(`/api/command-center/risks?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load executive risk matrix');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchExecutiveActions(filters?: {
  source?: string;
  severity?: string;
  safetyClassification?: string;
}): Promise<PrioritizedExecutiveAction[]> {
  const query = new URLSearchParams();
  if (filters?.source) query.append('source', filters.source);
  if (filters?.severity) query.append('severity', filters.severity);
  if (filters?.safetyClassification) query.append('safetyClassification', filters.safetyClassification);

  const res = await fetch(`/api/command-center/actions?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load executive action queue');
  }
  const json = await res.json();
  return json.data;
}

export async function generateExecutiveBrief(params?: {
  period?: ForecastPeriodType;
  refreshCache?: boolean;
}): Promise<AIExecutiveCommandBrief> {
  const res = await fetch('/api/command-center/brief', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params || {}),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to generate AI executive brief');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchExecutiveSnapshots(): Promise<{
  snapshots: ExecutiveSnapshot[];
  latest: ExecutiveSnapshot | null;
  previous: ExecutiveSnapshot | null;
  comparison: ExecutiveSnapshotComparison | null;
}> {
  const res = await fetch('/api/command-center/snapshots');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load executive snapshots');
  }
  const json = await res.json();
  return json.data;
}

export async function createExecutiveSnapshot(payload: {
  period?: string;
  notes?: string;
}): Promise<ExecutiveSnapshot> {
  const res = await fetch('/api/command-center/snapshots', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to create executive snapshot');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchExecutiveTerritories(): Promise<ExecutiveTerritoryProductSummary> {
  const res = await fetch('/api/command-center/territories');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load territory and product intelligence');
  }
  const json = await res.json();
  return json.data;
}
