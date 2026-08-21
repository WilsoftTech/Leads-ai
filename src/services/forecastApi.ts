import {
  DeterministicForecastSummary,
  OpportunityForecastContribution,
  ForecastRiskItem,
  RepForecastBreakdown,
  TerritoryForecastBreakdown,
  ProductForecastBreakdown,
  ForecastSimulationInput,
  ForecastSimulationResult,
  ForecastSnapshot,
  ForecastAccuracyMetrics,
  AIExecutiveForecastBrief,
  ForecastPeriodType,
} from '../types';

export async function fetchForecastSummary(
  period: ForecastPeriodType = 'THIS_MONTH',
  startDate?: string,
  endDate?: string
): Promise<DeterministicForecastSummary> {
  const params = new URLSearchParams();
  params.append('period', period);
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);

  const res = await fetch(`/api/forecast/summary?${params.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load forecast summary');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchPipelineContributions(
  period: ForecastPeriodType = 'THIS_MONTH',
  startDate?: string,
  endDate?: string
): Promise<{ contributions: OpportunityForecastContribution[]; totalCount: number }> {
  const params = new URLSearchParams();
  params.append('period', period);
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);

  const res = await fetch(`/api/forecast/pipeline-contributions?${params.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load pipeline contributions');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchForecastRisks(
  period: ForecastPeriodType = 'THIS_MONTH',
  startDate?: string,
  endDate?: string
): Promise<{ risks: ForecastRiskItem[]; totalCount: number }> {
  const params = new URLSearchParams();
  params.append('period', period);
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);

  const res = await fetch(`/api/forecast/risks?${params.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load forecast risks');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchQuotaBreakdown(
  period: ForecastPeriodType = 'THIS_MONTH',
  startDate?: string,
  endDate?: string
): Promise<{
  representatives: RepForecastBreakdown[];
  territories: TerritoryForecastBreakdown[];
  products: ProductForecastBreakdown[];
}> {
  const params = new URLSearchParams();
  params.append('period', period);
  if (startDate) params.append('startDate', startDate);
  if (endDate) params.append('endDate', endDate);

  const res = await fetch(`/api/forecast/quota-breakdown?${params.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load quota breakdown');
  }
  const json = await res.json();
  return json.data;
}

export async function runForecastSimulation(
  input: ForecastSimulationInput
): Promise<ForecastSimulationResult> {
  const res = await fetch('/api/forecast/simulate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to run scenario simulation');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchForecastSnapshots(): Promise<ForecastSnapshot[]> {
  const res = await fetch('/api/forecast/snapshots');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load forecast snapshots');
  }
  const json = await res.json();
  return json.data.snapshots;
}

export async function createForecastSnapshotApi(
  period: ForecastPeriodType = 'THIS_MONTH',
  notes?: string
): Promise<ForecastSnapshot> {
  const res = await fetch('/api/forecast/snapshots', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ period, notes }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to capture snapshot');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchForecastAccuracy(): Promise<ForecastAccuracyMetrics> {
  const res = await fetch('/api/forecast/accuracy');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load accuracy metrics');
  }
  const json = await res.json();
  return json.data;
}

export async function generateAIExecutiveBriefApi(
  period: ForecastPeriodType = 'THIS_MONTH',
  focusArea?: string,
  targetEntity?: string
): Promise<AIExecutiveForecastBrief> {
  const res = await fetch('/api/forecast/ai-brief', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ period, focusArea, targetEntity }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to generate AI executive brief');
  }
  const json = await res.json();
  return json.data;
}
