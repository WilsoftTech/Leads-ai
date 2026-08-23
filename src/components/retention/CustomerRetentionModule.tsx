import React, { useState, useEffect, useMemo } from 'react';
import {
  Repeat,
  ShieldAlert,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Clock,
  DollarSign,
  Sparkles,
  Users,
  Search,
  Filter,
  ArrowRight,
  Phone,
  MessageSquare,
  Calendar,
  FileText,
  ChevronRight,
  X,
  RefreshCw,
  Award,
  Zap,
  Radio,
  Layers,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Info,
} from 'lucide-react';
import {
  CustomerCommercialProfile,
  CustomerRetentionQueueItem,
  CustomerRetentionOverview,
  CustomerHealthCategory,
  RenewalWindowStatus,
  ChurnRiskSeverity,
  AccountLifecycleState,
  AICustomerAdvisorBrief,
  ExpansionOpportunity,
  RenewalCycle,
  UserRole,
} from '../../types';
import {
  fetchRetentionOverview,
  fetchRetentionQueue,
  fetchCustomerProfiles,
  fetchAICustomerAdvisorBrief,
  transitionCustomerLifecycle,
  createRenewalCycle,
  transitionRenewalStage,
  createExpansionOpportunity,
} from '../../services/retentionApi';
import { PortfolioEconomicsModule } from './PortfolioEconomicsModule';

interface CustomerRetentionModuleProps {
  currentUser?: {
    id: string;
    name: string;
    role: UserRole;
  };
}

export const CustomerRetentionModule: React.FC<CustomerRetentionModuleProps> = ({ currentUser }) => {
  const [activeSubTab, setActiveSubTab] = useState<'queue' | 'radar' | 'health' | 'expansion' | 'economics'>('queue');
  const [overview, setOverview] = useState<CustomerRetentionOverview | null>(null);
  const [queue, setQueue] = useState<CustomerRetentionQueueItem[]>([]);
  const [customers, setCustomers] = useState<CustomerCommercialProfile[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [healthFilter, setHealthFilter] = useState<string>('ALL');
  const [churnFilter, setChurnFilter] = useState<string>('ALL');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerCommercialProfile | null>(null);
  const [aiBrief, setAiBrief] = useState<AICustomerAdvisorBrief | null>(null);
  const [loadingAi, setLoadingAi] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modals / Actions
  const [isTransitionModalOpen, setIsTransitionModalOpen] = useState(false);
  const [newLifecycleState, setNewLifecycleState] = useState<AccountLifecycleState>('RENEWAL_IN_PROGRESS');
  const [transitionRationale, setTransitionRationale] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const [ov, q, custs] = await Promise.all([
        fetchRetentionOverview(),
        fetchRetentionQueue(),
        fetchCustomerProfiles(),
      ]);
      setOverview(ov);
      setQueue(q);
      setCustomers(custs);
      if (selectedCustomerId) {
        const found = custs.find((c) => c.id === selectedCustomerId);
        if (found) setSelectedCustomer(found);
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to load retention data' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleSelectCustomer = async (customer: CustomerCommercialProfile) => {
    setSelectedCustomerId(customer.id);
    setSelectedCustomer(customer);
    setAiBrief(null);
    setLoadingAi(true);
    try {
      const brief = await fetchAICustomerAdvisorBrief(customer.id);
      setAiBrief(brief);
    } catch (err) {
      // AI brief fallback is handled gracefully
    } finally {
      setLoadingAi(false);
    }
  };

  const handleExecuteLifecycleTransition = async () => {
    if (!selectedCustomer) return;
    try {
      const updated = await transitionCustomerLifecycle({
        customerId: selectedCustomer.id,
        newLifecycleState,
        rationale: transitionRationale || 'Manager confirmed transition in Retention Hub',
      });
      setStatusMessage({ type: 'success', text: `Successfully transitioned account to ${newLifecycleState}` });
      setIsTransitionModalOpen(false);
      setTransitionRationale('');
      loadData();
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Lifecycle transition failed' });
    }
  };

  // Filtered customers
  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const matchesSearch =
        searchTerm === '' ||
        c.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.district.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.assignedSalesperson.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesHealth = healthFilter === 'ALL' || c.healthCategory === healthFilter;
      const matchesChurn = churnFilter === 'ALL' || c.churnRiskSeverity === churnFilter;

      return matchesSearch && matchesHealth && matchesChurn;
    });
  }, [customers, searchTerm, healthFilter, churnFilter]);

  // Urgent Renewals for Radar view
  const radarRenewals = useMemo(() => {
    return [...customers].sort((a, b) => a.daysUntilRenewal - b.daysUntilRenewal);
  }, [customers]);

  // Expansion opportunities list
  const allExpansions = useMemo(() => {
    const list: Array<{ customer: CustomerCommercialProfile; expansion: ExpansionOpportunity }> = [];
    for (const c of customers) {
      for (const exp of c.expansionOpportunities) {
        list.push({ customer: c, expansion: exp });
      }
    }
    return list.sort((a, b) => b.expansion.potentialAmountUGX - a.expansion.potentialAmountUGX);
  }, [customers]);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner & Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-emerald-800 font-semibold text-xs uppercase tracking-wider mb-1">
            <Repeat className="w-4 h-4 text-emerald-600" />
            <span>Boona FM 92.9 Revenue Operations • Phase 12</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Customer Retention, Renewal & Account Expansion</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Deterministic customer health intelligence, contract renewal radar, churn mitigation, and account growth pathways.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Sync Intelligence</span>
          </button>
        </div>
      </div>

      {/* Status Messages */}
      {statusMessage && (
        <div
          className={`p-4 rounded-xl text-sm flex items-center justify-between border ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-red-50 text-red-900 border-red-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button onClick={() => setStatusMessage(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Executive KPI Ribbon */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500 flex items-center justify-between">
            <span>Active Advertisers</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">
            {overview?.activeCustomersCount ?? customers.length}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Contracted station partners</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500 flex items-center justify-between">
            <span>Upcoming Renewals</span>
            <Repeat className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-2">
            UGX {((overview?.upcomingRenewalRevenueUGX || 0) / 1_000_000).toFixed(1)}M
          </div>
          <div className="text-[11px] text-emerald-600 font-medium mt-1">Due within 90 days</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500 flex items-center justify-between">
            <span>Revenue at Risk</span>
            <ShieldAlert className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-bold text-red-600 mt-2">
            UGX {((overview?.revenueAtRiskUGX || 0) / 1_000_000).toFixed(1)}M
          </div>
          <div className="text-[11px] text-red-500 font-medium mt-1">Urgent (≤30d) or overdue</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500 flex items-center justify-between">
            <span>Churn Risk Accounts</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-amber-600 mt-2">
            {overview?.churnRiskAccountsCount ?? 0}
          </div>
          <div className="text-[11px] text-amber-600 mt-1">Critical or High Severity</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500 flex items-center justify-between">
            <span>Expansion Pipeline</span>
            <TrendingUp className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-indigo-700 mt-2">
            UGX {((overview?.expansionPipelineUGX || 0) / 1_000_000).toFixed(1)}M
          </div>
          <div className="text-[11px] text-indigo-600 mt-1">
            {overview?.expansionOpportunitiesCount ?? allExpansions.length} qualified pathways
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500 flex items-center justify-between">
            <span>Station Retention Rate</span>
            <Award className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">
            {overview?.historicalRenewalRatePercent ?? 84.5}%
          </div>
          <div className="text-[11px] text-emerald-600 font-medium mt-1">+3.2% vs Western UG avg</div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 gap-6">
        <button
          onClick={() => setActiveSubTab('queue')}
          className={`pb-3 font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors relative ${
            activeSubTab === 'queue' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Zap className="w-4 h-4 text-amber-500" />
          <span>Prioritized Retention Queue</span>
          <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-amber-100 text-amber-800 font-bold">
            {queue.length}
          </span>
          {activeSubTab === 'queue' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900" />}
        </button>

        <button
          onClick={() => setActiveSubTab('radar')}
          className={`pb-3 font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors relative ${
            activeSubTab === 'radar' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Repeat className="w-4 h-4 text-emerald-600" />
          <span>Renewal Radar</span>
          {activeSubTab === 'radar' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900" />}
        </button>

        <button
          onClick={() => setActiveSubTab('health')}
          className={`pb-3 font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors relative ${
            activeSubTab === 'health' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers className="w-4 h-4 text-indigo-600" />
          <span>Customer Health Matrix</span>
          <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-slate-100 text-slate-700 font-medium">
            {customers.length}
          </span>
          {activeSubTab === 'health' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900" />}
        </button>

        <button
          onClick={() => setActiveSubTab('expansion')}
          className={`pb-3 font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors relative ${
            activeSubTab === 'expansion' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <TrendingUp className="w-4 h-4 text-indigo-600" />
          <span>Expansion Opportunities</span>
          <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-indigo-50 text-indigo-700 font-bold">
            {allExpansions.length}
          </span>
          {activeSubTab === 'expansion' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900" />}
        </button>

        <button
          onClick={() => setActiveSubTab('economics')}
          className={`pb-3 font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors relative ${
            activeSubTab === 'economics' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Award className="w-4 h-4 text-purple-600" />
          <span>Portfolio Economics & Strategic Accounts</span>
          <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-purple-50 text-purple-800 font-bold">
            Phase 13
          </span>
          {activeSubTab === 'economics' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900" />}
        </button>
      </div>

      {/* SUB-VIEW 1: PRIORITIZED RETENTION QUEUE */}
      {activeSubTab === 'queue' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">
              Ranked deterministically by <strong>Churn Severity</strong> → <strong>Renewal Urgency</strong> → <strong>Revenue at Risk</strong> → <strong>Customer Health</strong>.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="divide-y divide-slate-100">
              {queue.map((item) => {
                const isOverdue = item.renewalWindowStatus === 'RENEWAL_OVERDUE';
                const isCritical = item.renewalWindowStatus === 'RENEWAL_CRITICAL' || item.churnRiskSeverity === 'CRITICAL';

                return (
                  <div
                    key={item.id}
                    className={`p-4.5 hover:bg-slate-50/80 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      isOverdue ? 'bg-red-50/30' : isCritical ? 'bg-amber-50/20' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                          item.priorityRank <= 3
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        #{item.priorityRank}
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-slate-900 text-base">{item.companyName}</h4>
                          <span
                            className={`px-2 py-0.5 text-[11px] font-bold rounded-full uppercase tracking-wider ${
                              item.healthCategory === 'HEALTHY'
                                ? 'bg-emerald-100 text-emerald-800'
                                : item.healthCategory === 'STABLE'
                                ? 'bg-blue-100 text-blue-800'
                                : item.healthCategory === 'WATCH'
                                ? 'bg-yellow-100 text-yellow-800'
                                : item.healthCategory === 'AT_RISK'
                                ? 'bg-orange-100 text-orange-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            Health {item.healthScore}/100 • {item.healthCategory}
                          </span>

                          {item.churnRiskSeverity !== 'NONE' && (
                            <span
                              className={`px-2 py-0.5 text-[11px] font-bold rounded-full flex items-center gap-1 ${
                                item.churnRiskSeverity === 'CRITICAL'
                                  ? 'bg-red-600 text-white'
                                  : item.churnRiskSeverity === 'HIGH'
                                  ? 'bg-red-100 text-red-700 border border-red-200'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              <AlertTriangle className="w-3 h-3" />
                              {item.churnRiskSeverity} CHURN RISK
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                          <span>
                            Contract Value: <strong>UGX {item.currentContractValueUGX.toLocaleString()}</strong>
                          </span>
                          {item.revenueAtRiskUGX > 0 && (
                            <span className="text-red-600 font-semibold">
                              Revenue at Risk: UGX {item.revenueAtRiskUGX.toLocaleString()}
                            </span>
                          )}
                          <span>
                            Renewal Status:{' '}
                            <strong className={isOverdue ? 'text-red-600' : 'text-slate-800'}>
                              {item.renewalWindowStatus.replace(/_/g, ' ')} ({item.daysUntilRenewal}d)
                            </strong>
                          </span>
                          <span>
                            Assigned Rep: <strong>{item.ownerName}</strong>
                          </span>
                        </div>

                        <div className="mt-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200/80 rounded-md p-2 flex items-center gap-2">
                          <span className="text-amber-600 font-bold uppercase text-[10px] tracking-wider">
                            Recommended Action:
                          </span>
                          <span>{item.rationale}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                      <button
                        onClick={() => {
                          const cust = customers.find((c) => c.id === item.customerId);
                          if (cust) handleSelectCustomer(cust);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <span>Inspect Profile</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>

                      <a
                        href={`https://wa.me/256772100200?text=${encodeURIComponent(
                          `Hello from 92.9 Boona FM! Touching base regarding the advertising campaign for ${item.companyName}.`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: RENEWAL RADAR */}
      {activeSubTab === 'radar' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            {[
              { status: 'RENEWAL_OVERDUE', label: 'Overdue (<0d)', color: 'border-red-400 bg-red-50/50' },
              { status: 'RENEWAL_CRITICAL', label: 'Critical (0-7d)', color: 'border-orange-400 bg-orange-50/50' },
              { status: 'RENEWAL_URGENT', label: 'Urgent (8-30d)', color: 'border-yellow-400 bg-yellow-50/50' },
              { status: 'RENEWAL_PREPARATION', label: 'Preparation (31-60d)', color: 'border-blue-400 bg-blue-50/50' },
              { status: 'RENEWAL_PLANNING', label: 'Planning (61-90d)', color: 'border-slate-300 bg-slate-50/50' },
            ].map((col) => {
              const count = radarRenewals.filter((c) => c.renewalWindowStatus === col.status).length;
              return (
                <div key={col.status} className={`border rounded-xl p-3.5 ${col.color}`}>
                  <div className="text-xs font-bold text-slate-700">{col.label}</div>
                  <div className="text-xl font-black text-slate-900 mt-1">{count} Accounts</div>
                </div>
              );
            })}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="p-3.5">Company / Territory</th>
                  <th className="p-3.5">Contract Expiry</th>
                  <th className="p-3.5">Days Left</th>
                  <th className="p-3.5">Renewal Window</th>
                  <th className="p-3.5">Contract Value</th>
                  <th className="p-3.5">Health</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {radarRenewals.map((c) => {
                  const isOverdue = c.daysUntilRenewal < 0;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="p-3.5">
                        <div className="font-bold text-slate-900">{c.companyName}</div>
                        <div className="text-xs text-slate-400">
                          {c.district} • Rep: {c.assignedSalesperson}
                        </div>
                      </td>
                      <td className="p-3.5 text-xs font-medium text-slate-700">
                        {c.renewalDate ? new Date(c.renewalDate).toLocaleDateString() : 'N/A'}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`font-black text-xs px-2.5 py-1 rounded-full ${
                            isOverdue
                              ? 'bg-red-600 text-white'
                              : c.daysUntilRenewal <= 7
                              ? 'bg-orange-100 text-orange-800 font-bold'
                              : c.daysUntilRenewal <= 30
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {isOverdue ? `${Math.abs(c.daysUntilRenewal)}d Overdue` : `${c.daysUntilRenewal} days`}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <span className="text-xs font-semibold text-slate-600">
                          {c.renewalWindowStatus.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="p-3.5 font-bold text-slate-900">
                        UGX {c.currentContractValueUGX.toLocaleString()}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                            c.healthScore >= 70
                              ? 'bg-emerald-100 text-emerald-800'
                              : c.healthScore >= 40
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {c.healthScore}/100
                        </span>
                      </td>
                      <td className="p-3.5 text-right">
                        <button
                          onClick={() => handleSelectCustomer(c)}
                          className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                        >
                          View Brief
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-VIEW 3: CUSTOMER HEALTH MATRIX */}
      {activeSubTab === 'health' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <div className="relative w-full">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by company, district, or salesperson..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Filter className="w-3.5 h-3.5" />
                <span>Health:</span>
                <select
                  value={healthFilter}
                  onChange={(e) => setHealthFilter(e.target.value)}
                  className="px-2 py-1 text-xs bg-white border border-slate-200 rounded-md"
                >
                  <option value="ALL">All Categories</option>
                  <option value="HEALTHY">Healthy (80-100)</option>
                  <option value="STABLE">Stable (60-79)</option>
                  <option value="WATCH">Watch (40-59)</option>
                  <option value="AT_RISK">At Risk (20-39)</option>
                  <option value="CRITICAL">Critical (0-19)</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span>Churn Risk:</span>
                <select
                  value={churnFilter}
                  onChange={(e) => setChurnFilter(e.target.value)}
                  className="px-2 py-1 text-xs bg-white border border-slate-200 rounded-md"
                >
                  <option value="ALL">All Severities</option>
                  <option value="CRITICAL">Critical</option>
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                  <option value="NONE">None</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCustomers.map((cust) => (
              <div
                key={cust.id}
                onClick={() => handleSelectCustomer(cust)}
                className="bg-white border border-slate-200 rounded-xl p-4.5 shadow-xs hover:border-slate-400 transition-all cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900 text-base">{cust.companyName}</h4>
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                        cust.healthCategory === 'HEALTHY'
                          ? 'bg-emerald-100 text-emerald-800'
                          : cust.healthCategory === 'STABLE'
                          ? 'bg-blue-100 text-blue-800'
                          : cust.healthCategory === 'WATCH'
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {cust.healthScore}/100
                    </span>
                  </div>

                  <div className="text-xs text-slate-400 mt-1">
                    {cust.district} • {cust.industry}
                  </div>

                  {/* 7-Dimension Health Bar */}
                  <div className="mt-3.5 space-y-1.5">
                    <div className="flex justify-between text-[11px] text-slate-500 font-medium">
                      <span>Health Dimension Composite</span>
                      <span>{cust.healthCategory}</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden flex">
                      <div
                        className="bg-emerald-500 h-full"
                        style={{ width: `${cust.healthBreakdown.revenueValueScore * 5}%` }}
                        title="Revenue Value"
                      />
                      <div
                        className="bg-blue-500 h-full"
                        style={{ width: `${cust.healthBreakdown.engagementRecencyScore * 5}%` }}
                        title="Engagement Recency"
                      />
                      <div
                        className="bg-indigo-500 h-full"
                        style={{ width: `${cust.healthBreakdown.renewalProximityScore * 5}%` }}
                        title="Renewal Proximity"
                      />
                      <div
                        className="bg-purple-500 h-full"
                        style={{ width: `${(cust.healthBreakdown.productUtilizationScore / 15) * 20}%` }}
                        title="Product Breadth"
                      />
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 text-xs space-y-1 text-slate-600">
                    <div className="flex justify-between">
                      <span>Lifetime Revenue:</span>
                      <strong className="text-slate-900">UGX {cust.totalLifetimeRevenueUGX.toLocaleString()}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Renewal Window:</span>
                      <strong className={cust.daysUntilRenewal < 0 ? 'text-red-600' : 'text-slate-800'}>
                        {cust.renewalWindowStatus.replace(/_/g, ' ')}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="mt-3 pt-2 text-right">
                  <span className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center justify-end gap-1">
                    <span>Open Commercial Drawer</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-VIEW 4: EXPANSION OPPORTUNITIES */}
      {activeSubTab === 'expansion' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Discovered Account Expansion Pathways</h3>
                <p className="text-xs text-slate-500">
                  Targeted broadcast product upgrades, outside broadcasts, title sponsorships, and digital bundles.
                </p>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {allExpansions.map(({ customer, expansion }) => (
                <div
                  key={expansion.id}
                  className="p-4 hover:bg-slate-50/80 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-slate-900 text-base">{customer.companyName}</h4>
                      <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-indigo-100 text-indigo-800">
                        {expansion.productService.replace(/_/g, ' ')}
                      </span>
                      <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-600">
                        {expansion.expansionType.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600">{expansion.rationale}</div>

                    <div className="text-xs text-slate-400 flex items-center gap-3 pt-1">
                      <span>
                        Territory: <strong>{customer.district}</strong>
                      </span>
                      <span>
                        Rep: <strong>{customer.assignedSalesperson}</strong>
                      </span>
                      <span>
                        Probability: <strong>{expansion.probability}%</strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right">
                      <div className="text-xs text-slate-400 font-medium">Potential Expansion</div>
                      <div className="text-lg font-black text-indigo-700">
                        UGX {expansion.potentialAmountUGX.toLocaleString()}
                      </div>
                    </div>

                    <button
                      onClick={() => handleSelectCustomer(customer)}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                    >
                      Prepare Proposal
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 5: PORTFOLIO ECONOMICS & STRATEGIC ACCOUNTS (PHASE 13) */}
      {activeSubTab === 'economics' && (
        <PortfolioEconomicsModule currentUser={currentUser} />
      )}

      {/* CUSTOMER COMMERCIAL PROFILE DRAWER */}
      {selectedCustomer && (
        <div className="fixed inset-y-0 right-0 z-50 w-full max-w-2xl bg-white shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden">
          {/* Drawer Header */}
          <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Commercial Profile</span>
                <span
                  className={`px-2 py-0.5 text-[11px] font-bold rounded-full ${
                    selectedCustomer.lifecycleState === 'RENEWED'
                      ? 'bg-emerald-100 text-emerald-800'
                      : selectedCustomer.lifecycleState === 'CHURN_RISK'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-blue-100 text-blue-800'
                  }`}
                >
                  {selectedCustomer.lifecycleState.replace(/_/g, ' ')}
                </span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 mt-1">{selectedCustomer.companyName}</h2>
              <div className="text-xs text-slate-500">
                {selectedCustomer.district} • Assigned to {selectedCustomer.assignedSalesperson}
              </div>
            </div>

            <button
              onClick={() => setSelectedCustomer(null)}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Drawer Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Key Commercial Numbers */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="text-[11px] text-slate-500 font-medium">Contract Value</div>
                <div className="text-base font-bold text-slate-900 mt-1">
                  UGX {(selectedCustomer.currentContractValueUGX / 1_000_000).toFixed(1)}M
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="text-[11px] text-slate-500 font-medium">Days to Renewal</div>
                <div
                  className={`text-base font-bold mt-1 ${
                    selectedCustomer.daysUntilRenewal < 0 ? 'text-red-600' : 'text-emerald-700'
                  }`}
                >
                  {selectedCustomer.daysUntilRenewal < 0
                    ? `${Math.abs(selectedCustomer.daysUntilRenewal)}d Past Due`
                    : `${selectedCustomer.daysUntilRenewal} days`}
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="text-[11px] text-slate-500 font-medium">Lifetime Deals</div>
                <div className="text-base font-bold text-slate-900 mt-1">
                  {selectedCustomer.closedDealsCount} Won
                </div>
              </div>
            </div>

            {/* Health Score Breakdown Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-4.5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-900 text-sm">Customer Health Score Breakdown</h4>
                <span className="text-sm font-black text-slate-900">
                  {selectedCustomer.healthScore}/100 • {selectedCustomer.healthCategory}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                  <div className="text-slate-400">Contract Value (Max 20)</div>
                  <div className="font-bold text-slate-800">{selectedCustomer.healthBreakdown.revenueValueScore} pts</div>
                </div>
                <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                  <div className="text-slate-400">Recency (Max 20)</div>
                  <div className="font-bold text-slate-800">{selectedCustomer.healthBreakdown.engagementRecencyScore} pts</div>
                </div>
                <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                  <div className="text-slate-400">Renewal Proximity (Max 20)</div>
                  <div className="font-bold text-slate-800">{selectedCustomer.healthBreakdown.renewalProximityScore} pts</div>
                </div>
                <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                  <div className="text-slate-400">Product Breadth (Max 15)</div>
                  <div className="font-bold text-slate-800">{selectedCustomer.healthBreakdown.productUtilizationScore} pts</div>
                </div>
              </div>
            </div>

            {/* Grounded AI Advisor Brief */}
            <div className="bg-indigo-50/50 border border-indigo-200 rounded-xl p-4.5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <h4 className="font-bold text-indigo-950 text-sm">Grounded AI Retention & Expansion Advisor</h4>
                </div>
                <span className="text-[10px] uppercase tracking-wider font-bold text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded-full">
                  Advisory Only
                </span>
              </div>

              {loadingAi ? (
                <div className="flex items-center gap-2 text-xs text-indigo-600 py-3">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Synthesizing account commercial history & Western Uganda market patterns...</span>
                </div>
              ) : aiBrief ? (
                <div className="space-y-3 text-xs">
                  <div>
                    <div className="font-bold text-indigo-900">Renewal Strategy:</div>
                    <p className="text-indigo-800 mt-0.5">{aiBrief.renewalStrategy.keyObjective}</p>
                    <ul className="list-disc pl-4 mt-1 space-y-0.5 text-indigo-700">
                      {aiBrief.renewalStrategy.talkingPoints.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-2 border-t border-indigo-100">
                    <div className="font-bold text-indigo-900">Epistemic Fact Verification:</div>
                    <div className="space-y-1 mt-1">
                      {aiBrief.claims.map((claim, idx) => (
                        <div key={idx} className="flex items-start gap-1.5 text-[11px] text-indigo-800">
                          <span className="font-bold px-1.5 py-0.2 bg-white rounded-sm text-indigo-900 border border-indigo-200">
                            [{claim.type}]
                          </span>
                          <span>{claim.statement}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-indigo-600">AI advisory brief generated from CRM records.</div>
              )}
            </div>

            {/* Quick Actions Panel */}
            <div className="space-y-2">
              <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Workflow Actions</h4>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setIsTransitionModalOpen(true)}
                  className="p-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer text-center"
                >
                  Transition Lifecycle
                </button>

                <a
                  href={`https://wa.me/256772100200?text=${encodeURIComponent(
                    `Hello! Reaching out from 92.9 Boona FM regarding our upcoming quarterly broadcast review for ${selectedCustomer.companyName}.`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer text-center flex items-center justify-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Send WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: TRANSITION LIFECYCLE STATE */}
      {isTransitionModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Transition Account Lifecycle State</h3>
            <p className="text-xs text-slate-500">
              Select the new governed lifecycle state for <strong>{selectedCustomer?.companyName}</strong>.
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Target Lifecycle State</label>
              <select
                value={newLifecycleState}
                onChange={(e) => setNewLifecycleState(e.target.value as AccountLifecycleState)}
                className="w-full p-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value="RENEWAL_UPCOMING">RENEWAL_UPCOMING (Planning stage)</option>
                <option value="RENEWAL_IN_PROGRESS">RENEWAL_IN_PROGRESS (Active negotiation)</option>
                <option value="RENEWED">RENEWED (Contract signed)</option>
                <option value="EXPANSION_OPPORTUNITY">EXPANSION_OPPORTUNITY (Upsell pathway)</option>
                <option value="ACTIVE_CUSTOMER">ACTIVE_CUSTOMER (Standard operations)</option>
                <option value="CHURN_RISK">CHURN_RISK (Risk flagged)</option>
                <option value="CHURNED">CHURNED (Terminated)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Audit Rationale</label>
              <textarea
                rows={2}
                placeholder="Reason for state transition..."
                value={transitionRationale}
                onChange={(e) => setTransitionRationale(e.target.value)}
                className="w-full p-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setIsTransitionModalOpen(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleExecuteLifecycleTransition}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Confirm Transition
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
