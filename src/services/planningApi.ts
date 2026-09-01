import {
  CommercialPlanningOverview,
  CommercialPlanTargetRequirement,
  TerritoryTargetAllocation,
  ProductTargetAllocation,
  SalespersonTargetAllocation,
  StrategicAccountTargetAllocation,
  TargetAllocationReconciliation,
  CommercialCapacityPlan,
  CommercialBudgetPlan,
  CommercialGrowthScenario,
  SensitivityAnalysisResult,
  AICommercialPlanningBrief,
  CommercialPlanSnapshot,
  CommercialPlanComparison,
  ForecastPeriodType,
  TargetAllocationMethod,
} from '../types';

export async function fetchCommercialPlanningOverview(params?: {
  period?: ForecastPeriodType | string;
  targetRevenueUGX?: number;
  allocationMethod?: TargetAllocationMethod;
  customStart?: string;
  customEnd?: string;
}): Promise<CommercialPlanningOverview> {
  const query = new URLSearchParams();
  if (params?.period) query.append('period', params.period);
  if (params?.targetRevenueUGX) query.append('targetRevenueUGX', String(params.targetRevenueUGX));
  if (params?.allocationMethod) query.append('allocationMethod', params.allocationMethod);
  if (params?.customStart) query.append('customStart', params.customStart);
  if (params?.customEnd) query.append('customEnd', params.customEnd);

  const res = await fetch(`/api/planning/overview?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load commercial planning overview');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchCommercialPlanRequirements(params?: {
  period?: ForecastPeriodType | string;
  targetRevenueUGX?: number;
}): Promise<CommercialPlanTargetRequirement> {
  const query = new URLSearchParams();
  if (params?.period) query.append('period', params.period);
  if (params?.targetRevenueUGX) query.append('targetRevenueUGX', String(params.targetRevenueUGX));

  const res = await fetch(`/api/planning/requirements?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load plan target requirements');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchTargetAllocations(params: {
  targetRevenueUGX: number;
  allocationMethod?: TargetAllocationMethod;
}): Promise<{
  territories: TerritoryTargetAllocation[];
  products: ProductTargetAllocation[];
  salespeople: SalespersonTargetAllocation[];
  strategicAccounts: StrategicAccountTargetAllocation[];
  reconciliation: TargetAllocationReconciliation;
}> {
  const query = new URLSearchParams();
  query.append('targetRevenueUGX', String(params.targetRevenueUGX));
  if (params.allocationMethod) query.append('allocationMethod', params.allocationMethod);

  const res = await fetch(`/api/planning/allocations?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load target allocations');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchCommercialCapacity(targetRevenueUGX?: number): Promise<CommercialCapacityPlan> {
  const query = targetRevenueUGX ? `?targetRevenueUGX=${targetRevenueUGX}` : '';
  const res = await fetch(`/api/planning/capacity${query}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load commercial sales capacity');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchCommercialBudget(params?: {
  targetRevenueUGX?: number;
  budgetUGX?: number;
}): Promise<CommercialBudgetPlan> {
  const query = new URLSearchParams();
  if (params?.targetRevenueUGX) query.append('targetRevenueUGX', String(params.targetRevenueUGX));
  if (params?.budgetUGX) query.append('budgetUGX', String(params.budgetUGX));

  const res = await fetch(`/api/planning/budget?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load commercial budget plan');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchCommercialGrowthScenarios(params?: {
  period?: ForecastPeriodType;
  targetRevenueUGX?: number;
}): Promise<{
  list: CommercialGrowthScenario[];
  sensitivity: SensitivityAnalysisResult;
}> {
  const query = new URLSearchParams();
  if (params?.period) query.append('period', params.period);
  if (params?.targetRevenueUGX) query.append('targetRevenueUGX', String(params.targetRevenueUGX));

  const res = await fetch(`/api/planning/scenarios?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load growth scenarios');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchCommercialPlanningBrief(params?: {
  period?: string;
  refresh?: boolean;
}): Promise<AICommercialPlanningBrief> {
  const query = new URLSearchParams();
  if (params?.period) query.append('period', params.period);
  if (params?.refresh) query.append('refresh', 'true');

  const res = await fetch(`/api/planning/brief?${query.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to generate commercial planning brief');
  }
  const json = await res.json();
  return json.data;
}

export async function createCommercialPlanSnapshot(data: {
  planId?: string;
  period: string;
  status?: string;
  targetRevenueUGX: number;
  realizedRevenueUGX: number;
  forecastRevenueUGX: number;
  projectedGapUGX: number;
  requiredPipelineUGX: number;
  totalCapacityUGX: number;
  totalBudgetUGX: number;
  notes?: string;
}): Promise<CommercialPlanSnapshot> {
  const res = await fetch('/api/planning/snapshots', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to create plan snapshot');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchCommercialPlanSnapshots(): Promise<CommercialPlanSnapshot[]> {
  const res = await fetch('/api/planning/snapshots');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load plan snapshots');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchCommercialPlanComparison(): Promise<CommercialPlanComparison> {
  const res = await fetch('/api/planning/snapshots/compare');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to compare plan snapshots');
  }
  const json = await res.json();
  return json.data;
}
