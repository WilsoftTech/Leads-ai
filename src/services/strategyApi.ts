import {
  CommercialPortfolioStrategyReport,
  StrategicPriorityQueueItem,
  Executive306090Plan,
  TerritoryStrategySummary,
  ProductStrategySummary,
  GrowthLeverSummary,
  StrategicInitiative,
  StrategicScenarioSimulationInput,
  StrategicScenarioSimulationResult,
  AIExecutiveStrategyBrief,
  StrategicInitiativeStatus,
  ExecutiveActionQueueItem,
  ExecutionTrackingMetrics,
  ManagementEscalation,
  ApprovalRequest,
  CommercialExecutionReport,
} from '../types';

export async function fetchCommercialPortfolioStrategy(): Promise<CommercialPortfolioStrategyReport> {
  const res = await fetch('/api/strategy/portfolio');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load commercial portfolio strategy report');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchStrategicPriorityQueue(filters?: {
  segment?: string;
  urgency?: string;
  district?: string;
  search?: string;
}): Promise<StrategicPriorityQueueItem[]> {
  const params = new URLSearchParams();
  if (filters?.segment) params.append('segment', filters.segment);
  if (filters?.urgency) params.append('urgency', filters.urgency);
  if (filters?.district) params.append('district', filters.district);
  if (filters?.search) params.append('search', filters.search);

  const res = await fetch(`/api/strategy/priority-queue?${params.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load strategic priority queue');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchStrategic306090Plan(): Promise<Executive306090Plan> {
  const res = await fetch('/api/strategy/30-60-90-plan');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load 30/60/90-day growth plan');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchTerritoryStrategy(): Promise<TerritoryStrategySummary[]> {
  const res = await fetch('/api/strategy/territories');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load territory strategy matrix');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchProductStrategy(): Promise<ProductStrategySummary[]> {
  const res = await fetch('/api/strategy/products');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load product portfolio strategy');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchGrowthLevers(): Promise<GrowthLeverSummary[]> {
  const res = await fetch('/api/strategy/growth-levers');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load growth lever analysis');
  }
  const json = await res.json();
  return json.data;
}

export async function runStrategicScenarioSimulation(
  input: StrategicScenarioSimulationInput
): Promise<StrategicScenarioSimulationResult> {
  const res = await fetch('/api/strategy/simulate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to run strategic scenario simulation');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchAIExecutiveStrategyBrief(): Promise<AIExecutiveStrategyBrief> {
  const res = await fetch('/api/strategy/ai-brief');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load AI executive strategy brief');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchStrategicInitiatives(): Promise<StrategicInitiative[]> {
  const res = await fetch('/api/strategy/initiatives');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load strategic initiatives');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchStrategicInitiativeById(id: string): Promise<StrategicInitiative> {
  const res = await fetch(`/api/strategy/initiatives/${id}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load strategic initiative details');
  }
  const json = await res.json();
  return json.data;
}

export async function createStrategicInitiative(
  data: Partial<StrategicInitiative>
): Promise<StrategicInitiative> {
  const res = await fetch('/api/strategy/initiatives', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to create strategic initiative');
  }
  const json = await res.json();
  return json.data;
}

export async function transitionStrategicInitiative(
  id: string,
  targetState: StrategicInitiativeStatus,
  rationale?: string,
  extraUpdates?: Record<string, any>
): Promise<StrategicInitiative> {
  const res = await fetch(`/api/strategy/initiatives/${id}/transition`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ targetState, rationale, ...(extraUpdates || {}) }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to transition strategic initiative state');
  }
  const json = await res.json();
  return json.data;
}

// =========================================================
// PHASE 15: EXECUTIVE EXECUTION & ACTION MANAGEMENT APIS
// =========================================================

export async function fetchExecutiveActionQueue(filters?: {
  category?: string;
  priority?: string;
  status?: string;
  search?: string;
}): Promise<ExecutiveActionQueueItem[]> {
  const params = new URLSearchParams();
  if (filters?.category) params.append('category', filters.category);
  if (filters?.priority) params.append('priority', filters.priority);
  if (filters?.status) params.append('status', filters.status);
  if (filters?.search) params.append('search', filters.search);

  const res = await fetch(`/api/strategy/queue?${params.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load executive action queue');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchInitiativePerformance(): Promise<ExecutionTrackingMetrics> {
  const res = await fetch('/api/strategy/performance');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load initiative performance metrics');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchManagementEscalations(): Promise<ManagementEscalation[]> {
  const res = await fetch('/api/strategy/escalations');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load management escalations');
  }
  const json = await res.json();
  return json.data;
}

export async function resolveManagementEscalation(
  id: string,
  resolutionNotes: string,
  status: 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'RESOLVED' = 'RESOLVED'
): Promise<ManagementEscalation> {
  const res = await fetch(`/api/strategy/escalations/${id}/resolve`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resolutionNotes, status }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to resolve management escalation');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchPendingApprovals(): Promise<ApprovalRequest[]> {
  const res = await fetch('/api/strategy/approvals');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load pending approvals');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchCommercialExecutionReport(): Promise<CommercialExecutionReport> {
  const res = await fetch('/api/strategy/execution-report');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load commercial execution report');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchAIExecutiveExecutionAdvisorBrief(): Promise<any> {
  const res = await fetch('/api/strategy/executive-brief');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load AI executive execution advisor brief');
  }
  const json = await res.json();
  return json.data;
}

export async function approveStrategicInitiative(id: string, notes?: string): Promise<StrategicInitiative> {
  const res = await fetch(`/api/strategy/initiatives/${id}/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to approve strategic initiative');
  }
  const json = await res.json();
  return json.data;
}

export async function rejectStrategicInitiative(id: string, reason?: string): Promise<StrategicInitiative> {
  const res = await fetch(`/api/strategy/initiatives/${id}/reject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to reject strategic initiative');
  }
  const json = await res.json();
  return json.data;
}

export async function startStrategicInitiative(id: string, notes?: string): Promise<StrategicInitiative> {
  const res = await fetch(`/api/strategy/initiatives/${id}/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to start strategic initiative');
  }
  const json = await res.json();
  return json.data;
}

export async function blockStrategicInitiative(id: string, reason?: string): Promise<StrategicInitiative> {
  const res = await fetch(`/api/strategy/initiatives/${id}/block`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to block strategic initiative');
  }
  const json = await res.json();
  return json.data;
}

export async function completeStrategicInitiative(
  id: string,
  realizedRevenueImpactUGX?: number,
  notes?: string
): Promise<StrategicInitiative> {
  const res = await fetch(`/api/strategy/initiatives/${id}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ realizedRevenueImpactUGX, notes }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to complete strategic initiative');
  }
  const json = await res.json();
  return json.data;
}
