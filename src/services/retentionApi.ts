import {
  CustomerCommercialProfile,
  CustomerRetentionQueueItem,
  CustomerRetentionOverview,
  RenewalCycle,
  ExpansionOpportunity,
  AccountLifecycleState,
  RenewalStage,
  ExpansionStage,
  AICustomerAdvisorBrief,
} from '../types';

export async function fetchRetentionOverview(): Promise<CustomerRetentionOverview> {
  const res = await fetch('/api/retention/overview');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load retention overview');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchRetentionQueue(): Promise<CustomerRetentionQueueItem[]> {
  const res = await fetch('/api/retention/queue');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load retention queue');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchCustomerProfiles(filters?: {
  search?: string;
  healthCategory?: string;
  churnRisk?: string;
  renewalStatus?: string;
  lifecycleState?: string;
}): Promise<CustomerCommercialProfile[]> {
  const params = new URLSearchParams();
  if (filters?.search) params.append('search', filters.search);
  if (filters?.healthCategory) params.append('healthCategory', filters.healthCategory);
  if (filters?.churnRisk) params.append('churnRisk', filters.churnRisk);
  if (filters?.renewalStatus) params.append('renewalStatus', filters.renewalStatus);
  if (filters?.lifecycleState) params.append('lifecycleState', filters.lifecycleState);

  const res = await fetch(`/api/retention/customers?${params.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load customer profiles');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchCustomerProfileById(id: string): Promise<CustomerCommercialProfile> {
  const res = await fetch(`/api/retention/customers/${id}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || `Failed to load customer profile ${id}`);
  }
  const json = await res.json();
  return json.data;
}

export async function transitionCustomerLifecycle(params: {
  customerId: string;
  newLifecycleState: AccountLifecycleState;
  rationale?: string;
}): Promise<CustomerCommercialProfile> {
  const res = await fetch('/api/retention/lifecycle-transition', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to transition customer lifecycle state');
  }
  const json = await res.json();
  return json.data;
}

export async function createRenewalCycle(params: {
  customerId: string;
  contractStartDate?: string;
  contractEndDate?: string;
  renewalDate: string;
  currentContractValueUGX: number;
  targetRenewalValueUGX: number;
  stage?: RenewalStage;
  originalOpportunityId?: string;
}): Promise<RenewalCycle> {
  const res = await fetch('/api/retention/renewals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to create renewal cycle');
  }
  const json = await res.json();
  return json.data;
}

export async function transitionRenewalStage(params: {
  cycleId: string;
  newStage: RenewalStage;
  actualRenewedValueUGX?: number;
  lossReason?: string;
}): Promise<RenewalCycle> {
  const res = await fetch(`/api/retention/renewals/${params.cycleId}/stage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      newStage: params.newStage,
      actualRenewedValueUGX: params.actualRenewedValueUGX,
      lossReason: params.lossReason,
    }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to transition renewal stage');
  }
  const json = await res.json();
  return json.data;
}

export async function createExpansionOpportunity(params: {
  customerId: string;
  companyName: string;
  expansionType: string;
  productService: string;
  potentialAmountUGX: number;
  rationale?: string;
  evidence?: string[];
}): Promise<ExpansionOpportunity> {
  const res = await fetch('/api/retention/expansions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to create expansion opportunity');
  }
  const json = await res.json();
  return json.data;
}

export async function transitionExpansionStage(params: {
  expansionId: string;
  newStage: ExpansionStage;
}): Promise<ExpansionOpportunity> {
  const res = await fetch(`/api/retention/expansions/${params.expansionId}/stage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ newStage: params.newStage }),
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to transition expansion stage');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchAICustomerAdvisorBrief(customerId: string): Promise<AICustomerAdvisorBrief> {
  const res = await fetch(`/api/retention/ai-advisor/${customerId}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to generate AI advisor brief');
  }
  const json = await res.json();
  return json.data;
}
