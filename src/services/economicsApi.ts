import {
  PortfolioEconomicsReport,
  CustomerEconomicProfile,
  PortfolioConcentrationMetrics,
  AIStrategicAccountBrief,
} from '../types';

export async function fetchPortfolioEconomics(): Promise<PortfolioEconomicsReport> {
  const res = await fetch('/api/economics/portfolio');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load portfolio economics report');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchCustomerEconomicProfiles(filters?: {
  search?: string;
  tier?: string;
  segment?: string;
  strategicOnly?: boolean;
  district?: string;
}): Promise<CustomerEconomicProfile[]> {
  const params = new URLSearchParams();
  if (filters?.search) params.append('search', filters.search);
  if (filters?.tier) params.append('tier', filters.tier);
  if (filters?.segment) params.append('segment', filters.segment);
  if (filters?.strategicOnly) params.append('strategicOnly', 'true');
  if (filters?.district) params.append('district', filters.district);

  const res = await fetch(`/api/economics/customers?${params.toString()}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load customer economic profiles');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchCustomerEconomicProfileById(id: string): Promise<CustomerEconomicProfile> {
  const res = await fetch(`/api/economics/customers/${id}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || `Failed to load customer economic profile for ${id}`);
  }
  const json = await res.json();
  return json.data;
}

export async function fetchStrategicAccounts(): Promise<CustomerEconomicProfile[]> {
  const res = await fetch('/api/economics/strategic-accounts');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load strategic accounts');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchPortfolioConcentration(): Promise<PortfolioConcentrationMetrics> {
  const res = await fetch('/api/economics/concentration');
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to load portfolio concentration metrics');
  }
  const json = await res.json();
  return json.data;
}

export async function fetchAIStrategicAccountBrief(customerId: string): Promise<AIStrategicAccountBrief> {
  const res = await fetch(`/api/economics/ai-brief/${customerId}`);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || `Failed to load AI strategic brief for ${customerId}`);
  }
  const json = await res.json();
  return json.data;
}
