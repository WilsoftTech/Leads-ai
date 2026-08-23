import React, { useState, useEffect, useMemo } from 'react';
import {
  DollarSign,
  TrendingUp,
  ShieldAlert,
  Repeat,
  Sparkles,
  Award,
  AlertTriangle,
  Users,
  Search,
  Filter,
  BarChart3,
  PieChart,
  Layers,
  ChevronRight,
  X,
  RefreshCw,
  Info,
  CheckCircle2,
  ExternalLink,
  Target,
  ArrowUpRight,
  TrendingDown,
  Building,
  MapPin,
  Clock,
} from 'lucide-react';
import {
  CustomerEconomicProfile,
  PortfolioEconomicsReport,
  PortfolioConcentrationMetrics,
  EconomicValueTier,
  PortfolioSegment,
  StrategicTier,
  CustomerValueMovementState,
  AIStrategicAccountBrief,
  UserRole,
} from '../../types';
import {
  fetchPortfolioEconomics,
  fetchCustomerEconomicProfiles,
  fetchAIStrategicAccountBrief,
} from '../../services/economicsApi';

interface PortfolioEconomicsModuleProps {
  currentUser?: {
    id: string;
    name: string;
    role: UserRole;
  };
}

export const PortfolioEconomicsModule: React.FC<PortfolioEconomicsModuleProps> = ({ currentUser }) => {
  const [report, setReport] = useState<PortfolioEconomicsReport | null>(null);
  const [profiles, setProfiles] = useState<CustomerEconomicProfile[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [activeView, setActiveView] = useState<'table' | 'matrix' | 'expansion' | 'concentration' | 'strategic'>('table');

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [tierFilter, setTierFilter] = useState<string>('ALL');
  const [segmentFilter, setSegmentFilter] = useState<string>('ALL');
  const [districtFilter, setDistrictFilter] = useState<string>('ALL');

  // AI Strategic Advisor Modal
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<CustomerEconomicProfile | null>(null);
  const [aiBrief, setAiBrief] = useState<AIStrategicAccountBrief | null>(null);
  const [loadingAi, setLoadingAi] = useState<boolean>(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [repData, profData] = await Promise.all([
        fetchPortfolioEconomics(),
        fetchCustomerEconomicProfiles(),
      ]);
      setReport(repData);
      setProfiles(profData);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to load portfolio economics data' });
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

  const handleOpenAiBrief = async (customer: CustomerEconomicProfile) => {
    setSelectedCustomerId(customer.customerId);
    setSelectedProfile(customer);
    setIsAiModalOpen(true);
    setAiBrief(null);
    setLoadingAi(true);
    try {
      const brief = await fetchAIStrategicAccountBrief(customer.customerId);
      setAiBrief(brief);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to generate AI Strategic Account brief' });
    } finally {
      setLoadingAi(false);
    }
  };

  // Filtered Profiles
  const filteredProfiles = useMemo(() => {
    return profiles.filter((p) => {
      const matchesSearch =
        searchTerm === '' ||
        p.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.district.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.assignedSalesperson.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesTier = tierFilter === 'ALL' || p.economicValueTier === tierFilter;
      const matchesSegment = segmentFilter === 'ALL' || p.portfolioSegment === segmentFilter;
      const matchesDistrict = districtFilter === 'ALL' || p.district === districtFilter;

      return matchesSearch && matchesTier && matchesSegment && matchesDistrict;
    });
  }, [profiles, searchTerm, tierFilter, segmentFilter, districtFilter]);

  const strategicProfiles = useMemo(() => {
    return profiles.filter((p) => p.strategicAccountData.isStrategic);
  }, [profiles]);

  // District options
  const districtOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of profiles) {
      if (p.district) set.add(p.district);
    }
    return Array.from(set).sort();
  }, [profiles]);

  const formatUGX = (amountUGX: number) => {
    if (!amountUGX) return 'UGX 0';
    if (amountUGX >= 1_000_000) {
      return `UGX ${(amountUGX / 1_000_000).toFixed(1)}M`;
    }
    return `UGX ${(amountUGX / 1_000).toFixed(0)}K`;
  };

  const getTierBadge = (tier: EconomicValueTier) => {
    switch (tier) {
      case 'STRATEGIC':
        return 'bg-purple-50 text-purple-800 border-purple-200 font-bold';
      case 'HIGH_VALUE':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold';
      case 'GROWTH':
        return 'bg-indigo-50 text-indigo-800 border-indigo-200 font-semibold';
      case 'CORE':
        return 'bg-blue-50 text-blue-800 border-blue-200';
      case 'AT_RISK_VALUE':
        return 'bg-red-50 text-red-800 border-red-200 font-bold';
      case 'LOW_VALUE':
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getMovementBadge = (state: CustomerValueMovementState) => {
    switch (state) {
      case 'EXPANDING':
        return <span className="inline-flex items-center text-xs font-semibold text-emerald-700"><TrendingUp className="w-3.5 h-3.5 mr-1" /> Expanding</span>;
      case 'CONTRACTING':
        return <span className="inline-flex items-center text-xs font-semibold text-amber-700"><TrendingDown className="w-3.5 h-3.5 mr-1" /> Contracting</span>;
      case 'CHURNED':
        return <span className="inline-flex items-center text-xs font-semibold text-red-700"><AlertTriangle className="w-3.5 h-3.5 mr-1" /> Churned</span>;
      case 'REACTIVATED':
        return <span className="inline-flex items-center text-xs font-semibold text-indigo-700"><Sparkles className="w-3.5 h-3.5 mr-1" /> Reactivated</span>;
      case 'STABLE':
      default:
        return <span className="inline-flex items-center text-xs text-slate-600">Stable</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Reconciliation Info */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-indigo-800 font-semibold text-xs uppercase tracking-wider mb-1">
            <Award className="w-4 h-4 text-indigo-600" />
            <span>Boona FM 92.9 Strategic Commercial Intelligence • Phase 13</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Customer Lifetime Value & Portfolio Economics</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Deterministic CLV models, revenue concentration analytics, account penetration, and strategic account governance.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {report?.financialReconciliation?.isReconciled && (
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-medium border border-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Closed-Won Reconciled (UGX {((report.totalRealizedCustomerRevenueUGX || 0) / 1_000_000).toFixed(1)}M)</span>
            </div>
          )}

          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Sync Economics</span>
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

      {/* Executive Financial Metrics Ribbon */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500 flex items-center justify-between">
            <span>Realized Revenue</span>
            <DollarSign className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-2">
            {formatUGX(report?.totalRealizedCustomerRevenueUGX || 0)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Authoritative Closed-Won</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500 flex items-center justify-between">
            <span>Active Contracts</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-xl font-bold text-blue-700 mt-2">
            {formatUGX(report?.activeCustomerRevenueUGX || 0)}
          </div>
          <div className="text-[11px] text-blue-600 mt-1">{report?.activeCustomerCount || 0} active accounts</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500 flex items-center justify-between">
            <span>Expected Renewals</span>
            <Repeat className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-bold text-emerald-700 mt-2">
            {formatUGX(report?.expectedRenewalRevenueUGX || 0)}
          </div>
          <div className="text-[11px] text-emerald-600 mt-1">Probability-weighted</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500 flex items-center justify-between">
            <span>Expected Expansions</span>
            <TrendingUp className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-xl font-bold text-indigo-700 mt-2">
            {formatUGX(report?.expectedExpansionRevenueUGX || 0)}
          </div>
          <div className="text-[11px] text-indigo-600 mt-1">{report?.expansionCustomerCount || 0} qualified accounts</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500 flex items-center justify-between">
            <span>Revenue at Risk</span>
            <ShieldAlert className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-xl font-bold text-red-600 mt-2">
            {formatUGX(report?.revenueAtRiskUGX || 0)}
          </div>
          <div className="text-[11px] text-red-500 mt-1">Imminent or overdue</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500 flex items-center justify-between">
            <span>Portfolio CLV</span>
            <Sparkles className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-xl font-bold text-purple-700 mt-2">
            {formatUGX(report?.estimatedPortfolioCLV_UGX || 0)}
          </div>
          <div className="text-[11px] text-purple-600 mt-1">Realized + Future Value</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500 flex items-center justify-between">
            <span>Strategic Accounts</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-xl font-bold text-amber-600 mt-2">
            {report?.strategicCustomerCount || strategicProfiles.length}
          </div>
          <div className="text-[11px] text-amber-600 mt-1">Tier 1 & Tier 2 Accounts</div>
        </div>
      </div>

      {/* Sub-View Navigation Tabs */}
      <div className="flex border-b border-slate-200 gap-6 overflow-x-auto">
        <button
          onClick={() => setActiveView('table')}
          className={`pb-3 font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap relative ${
            activeView === 'table' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Building className="w-4 h-4 text-slate-600" />
          <span>Customer Portfolio Table</span>
          <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-slate-100 text-slate-700 font-bold">
            {filteredProfiles.length}
          </span>
          {activeView === 'table' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900" />}
        </button>

        <button
          onClick={() => setActiveView('matrix')}
          className={`pb-3 font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap relative ${
            activeView === 'matrix' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers className="w-4 h-4 text-indigo-600" />
          <span>Customer Value Matrix</span>
          {activeView === 'matrix' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900" />}
        </button>

        <button
          onClick={() => setActiveView('expansion')}
          className={`pb-3 font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap relative ${
            activeView === 'expansion' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <TrendingUp className="w-4 h-4 text-emerald-600" />
          <span>Expansion Matrix</span>
          {activeView === 'expansion' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900" />}
        </button>

        <button
          onClick={() => setActiveView('concentration')}
          className={`pb-3 font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap relative ${
            activeView === 'concentration' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <PieChart className="w-4 h-4 text-amber-500" />
          <span>Revenue Concentration & Risk</span>
          {activeView === 'concentration' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900" />}
        </button>

        <button
          onClick={() => setActiveView('strategic')}
          className={`pb-3 font-semibold text-sm flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap relative ${
            activeView === 'strategic' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Award className="w-4 h-4 text-purple-600" />
          <span>Strategic Accounts Deck</span>
          <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-purple-50 text-purple-800 font-bold">
            {strategicProfiles.length}
          </span>
          {activeView === 'strategic' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900" />}
        </button>
      </div>

      {/* VIEW 1: CUSTOMER PORTFOLIO TABLE */}
      {activeView === 'table' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-[260px]">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search customer, district, or sales rep..."
                  className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value)}
                className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
              >
                <option value="ALL">All Economic Tiers</option>
                <option value="STRATEGIC">Strategic</option>
                <option value="HIGH_VALUE">High Value</option>
                <option value="GROWTH">Growth</option>
                <option value="CORE">Core</option>
                <option value="AT_RISK_VALUE">At Risk Value</option>
                <option value="LOW_VALUE">Low Value</option>
              </select>

              <select
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
              >
                <option value="ALL">All Districts</option>
                {districtOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                value={segmentFilter}
                onChange={(e) => setSegmentFilter(e.target.value)}
                className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
              >
                <option value="ALL">All Portfolio Segments</option>
                <option value="STRATEGIC_ACCOUNT">Strategic Account</option>
                <option value="HIGH_VALUE_LOW_RISK">High Value / Low Risk</option>
                <option value="HIGH_VALUE_HIGH_RISK">High Value / High Risk</option>
                <option value="HIGH_VALUE_HIGH_EXPANSION">High Value / High Expansion</option>
                <option value="HIGH_REVENUE_UNDERPENETRATED">High Revenue / Underpenetrated</option>
                <option value="RENEWAL_CRITICAL">Renewal Critical</option>
                <option value="CHURN_RISK">Churn Risk</option>
              </select>
            </div>
          </div>

          {/* Table Container */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                    <th className="py-3.5 px-4">Customer & Territory</th>
                    <th className="py-3.5 px-3">Economic Tier</th>
                    <th className="py-3.5 px-3 text-right">Realized Revenue</th>
                    <th className="py-3.5 px-3 text-right">Current Contract</th>
                    <th className="py-3.5 px-3 text-right">Expected Renewal</th>
                    <th className="py-3.5 px-3 text-right">Expansion Pipeline</th>
                    <th className="py-3.5 px-3 text-right">Estimated CLV</th>
                    <th className="py-3.5 px-3 text-center">Health</th>
                    <th className="py-3.5 px-3 text-center">Trajectory</th>
                    <th className="py-3.5 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredProfiles.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-slate-400">
                        No customer economic profiles found matching criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredProfiles.map((p) => (
                      <tr key={p.customerId} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900">{p.companyName}</div>
                          <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                            <MapPin className="w-3 h-3 text-slate-400" />
                            <span>{p.district}</span>
                            <span>•</span>
                            <span>{p.assignedSalesperson}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <span className={`inline-block px-2.5 py-1 text-xs rounded-full border ${getTierBadge(p.economicValueTier)}`}>
                            {p.economicValueTier.replace('_', ' ')}
                          </span>
                        </td>

                        <td className="py-3.5 px-3 text-right font-semibold text-slate-900">
                          {formatUGX(p.totalHistoricalRevenueUGX)}
                        </td>

                        <td className="py-3.5 px-3 text-right font-medium text-slate-700">
                          {formatUGX(p.currentContractValueUGX)}
                        </td>

                        <td className="py-3.5 px-3 text-right text-emerald-700 font-medium">
                          {formatUGX(p.clv.expectedRenewalValueUGX)}
                          <div className="text-[10px] text-slate-400">({Math.round(p.clv.renewalProbability * 100)}% prob)</div>
                        </td>

                        <td className="py-3.5 px-3 text-right text-indigo-700 font-medium">
                          {formatUGX(p.expansionPotentialUGX)}
                        </td>

                        <td className="py-3.5 px-3 text-right font-bold text-purple-700">
                          {formatUGX(p.clv.estimatedCLV_UGX)}
                        </td>

                        <td className="py-3.5 px-3 text-center">
                          <div className="inline-flex items-center gap-1 font-bold text-xs">
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${
                                p.currentHealthScore >= 75
                                  ? 'bg-emerald-500'
                                  : p.currentHealthScore >= 50
                                  ? 'bg-amber-500'
                                  : 'bg-red-500'
                              }`}
                            />
                            <span>{p.currentHealthScore}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-center">
                          {getMovementBadge(p.valueMovement.movementState)}
                        </td>

                        <td className="py-3.5 px-4 text-center">
                          <button
                            onClick={() => handleOpenAiBrief(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                            <span>AI Brief</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: CUSTOMER VALUE MATRIX (Value vs Churn Risk) */}
      {activeView === 'matrix' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-1">Customer Value × Churn Risk Matrix</h3>
            <p className="text-xs text-slate-500 mb-4">
              Strategic distribution of accounts across realized revenue scale and health risk. Prioritize immediate intervention on high-value accounts with critical churn risk.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Quadrant 1: High Value / At Risk (CRITICAL) */}
              <div className="bg-red-50/60 border border-red-200 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-sm text-red-900 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-red-600" />
                    High Value • High Churn Risk (Immediate Intervention)
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-800">
                    {profiles.filter((p) => p.totalHistoricalRevenueUGX >= 10_000_000 && p.currentHealthScore < 50).length} accounts
                  </span>
                </div>
                <div className="space-y-2 mt-3">
                  {profiles
                    .filter((p) => p.totalHistoricalRevenueUGX >= 10_000_000 && p.currentHealthScore < 50)
                    .map((p) => (
                      <div key={p.customerId} className="bg-white p-3 rounded-lg border border-red-200 flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-slate-900 text-sm">{p.companyName}</div>
                          <div className="text-xs text-slate-500">{p.district} • Revenue: {formatUGX(p.totalHistoricalRevenueUGX)}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs font-bold text-red-600">Risk: {formatUGX(p.revenueAtRiskUGX)}</div>
                          <button
                            onClick={() => handleOpenAiBrief(p)}
                            className="text-[11px] text-indigo-600 hover:underline mt-0.5 block font-medium"
                          >
                            Generate Brief →
                          </button>
                        </div>
                      </div>
                    ))}
                  {profiles.filter((p) => p.totalHistoricalRevenueUGX >= 10_000_000 && p.currentHealthScore < 50).length === 0 && (
                    <div className="text-xs text-slate-500 py-3 text-center">No high-value accounts at immediate risk.</div>
                  )}
                </div>
              </div>

              {/* Quadrant 2: High Value / Low Risk (STRATEGIC ANCHORS) */}
              <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-sm text-emerald-900 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-emerald-600" />
                    High Value • High Health (Strategic Core)
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    {profiles.filter((p) => p.totalHistoricalRevenueUGX >= 10_000_000 && p.currentHealthScore >= 70).length} accounts
                  </span>
                </div>
                <div className="space-y-2 mt-3">
                  {profiles
                    .filter((p) => p.totalHistoricalRevenueUGX >= 10_000_000 && p.currentHealthScore >= 70)
                    .map((p) => (
                      <div key={p.customerId} className="bg-white p-3 rounded-lg border border-emerald-200 flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-slate-900 text-sm">{p.companyName}</div>
                          <div className="text-xs text-slate-500">{p.district} • Revenue: {formatUGX(p.totalHistoricalRevenueUGX)}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs font-bold text-emerald-700">Health: {p.currentHealthScore}/100</div>
                          <button
                            onClick={() => handleOpenAiBrief(p)}
                            className="text-[11px] text-indigo-600 hover:underline mt-0.5 block font-medium"
                          >
                            Explore Growth →
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* Quadrant 3: Core Value / Low Risk */}
              <div className="bg-blue-50/60 border border-blue-200 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-sm text-blue-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-blue-600" />
                    Core Value • Stable Health (Maintain Cadence)
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                    {profiles.filter((p) => p.totalHistoricalRevenueUGX < 10_000_000 && p.currentHealthScore >= 50).length} accounts
                  </span>
                </div>
                <div className="space-y-2 mt-3 max-h-[220px] overflow-y-auto">
                  {profiles
                    .filter((p) => p.totalHistoricalRevenueUGX < 10_000_000 && p.currentHealthScore >= 50)
                    .map((p) => (
                      <div key={p.customerId} className="bg-white p-2.5 rounded-lg border border-blue-200 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-medium text-slate-900">{p.companyName}</span>
                          <span className="text-slate-400 ml-1.5">({p.district})</span>
                        </div>
                        <span className="font-semibold text-slate-700">{formatUGX(p.totalHistoricalRevenueUGX)}</span>
                      </div>
                    ))}
                </div>
              </div>

              {/* Quadrant 4: Low Value / High Risk */}
              <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-sm text-amber-900 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-600" />
                    Low Value • High Risk (Re-engagement / Low Touch)
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                    {profiles.filter((p) => p.totalHistoricalRevenueUGX < 10_000_000 && p.currentHealthScore < 50).length} accounts
                  </span>
                </div>
                <div className="space-y-2 mt-3 max-h-[220px] overflow-y-auto">
                  {profiles
                    .filter((p) => p.totalHistoricalRevenueUGX < 10_000_000 && p.currentHealthScore < 50)
                    .map((p) => (
                      <div key={p.customerId} className="bg-white p-2.5 rounded-lg border border-amber-200 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-medium text-slate-900">{p.companyName}</span>
                          <span className="text-slate-400 ml-1.5">({p.district})</span>
                        </div>
                        <span className="font-semibold text-amber-700">Health: {p.currentHealthScore}/100</span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: EXPANSION MATRIX */}
      {activeView === 'expansion' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-1">Account Penetration & Expansion Matrix</h3>
            <p className="text-xs text-slate-500 mb-4">
              Identifies underpenetrated accounts with large commercial headroom and qualified cross-sell opportunities across Western Uganda.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {profiles
                .filter((p) => p.expansionPotentialUGX > 0 || p.penetration.penetrationType === 'UNDERPENETRATED')
                .map((p) => (
                  <div key={p.customerId} className="bg-slate-50/70 border border-slate-200 rounded-xl p-4 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                          {p.penetration.penetrationType.replace('_', ' ')}
                        </span>
                        <span className="text-xs font-bold text-purple-700">
                          {p.penetration.catalogAdoptionRate * 100}% Catalog
                        </span>
                      </div>

                      <div className="font-bold text-slate-900 text-base mt-2.5">{p.companyName}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{p.district} • Rep: {p.assignedSalesperson}</div>

                      <div className="mt-3.5 space-y-1.5 text-xs">
                        <div className="flex justify-between text-slate-600">
                          <span>Current Realized:</span>
                          <span className="font-semibold text-slate-900">{formatUGX(p.totalHistoricalRevenueUGX)}</span>
                        </div>
                        <div className="flex justify-between text-emerald-700 font-medium">
                          <span>Expansion Headroom:</span>
                          <span className="font-bold">{formatUGX(p.expansionPotentialUGX)}</span>
                        </div>
                      </div>

                      {p.penetration.groundedExpansionRecommendations.length > 0 && (
                        <div className="mt-3.5 pt-3 border-t border-slate-200 space-y-1.5">
                          <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Recommended Add-Ons:</div>
                          {p.penetration.groundedExpansionRecommendations.slice(0, 2).map((r, idx) => (
                            <div key={idx} className="bg-white p-2 rounded-md border border-slate-200 text-xs">
                              <div className="font-semibold text-indigo-900">{r.productService.replace(/_/g, ' ')}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5">{r.rationale}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => handleOpenAiBrief(p)}
                      className="mt-4 w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Prepare Expansion Pitch</span>
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 4: REVENUE CONCENTRATION & RISK */}
      {activeView === 'concentration' && report && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Portfolio Concentration Analysis</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Monitors account, territory, and product dependency to protect against unexpected commercial shocks.
                </p>
              </div>

              <span
                className={`px-3 py-1 text-xs font-bold rounded-full border ${
                  report.concentration.concentrationLevel === 'CRITICAL_CONCENTRATION'
                    ? 'bg-red-100 text-red-800 border-red-300'
                    : report.concentration.concentrationLevel === 'HIGH_CONCENTRATION'
                    ? 'bg-amber-100 text-amber-800 border-amber-300'
                    : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                }`}
              >
                {report.concentration.concentrationLevel.replace('_', ' ')}
              </span>
            </div>

            {/* Warnings */}
            {report.concentration.warnings.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 mb-4 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  {report.concentration.warnings.map((w, i) => (
                    <div key={i}>{w}</div>
                  ))}
                </div>
              </div>
            )}

            {/* Top Concentration Gauges */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500 font-medium">Top 1 Customer Revenue Share</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  {report.concentration.topCustomerRevenueShare.sharePercent}%
                </div>
                <div className="text-xs text-slate-600 font-medium mt-1 truncate">
                  {report.concentration.topCustomerRevenueShare.customerName} ({formatUGX(report.concentration.topCustomerRevenueShare.revenueUGX)})
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500 font-medium">Top 5 Customers Revenue Share</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  {report.concentration.top5CustomersRevenueSharePercent}%
                </div>
                <div className="text-xs text-slate-600 font-medium mt-1">
                  {formatUGX(report.concentration.top5RevenueUGX)} of {formatUGX(report.totalRealizedCustomerRevenueUGX)}
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500 font-medium">Top 10 Customers Revenue Share</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  {report.concentration.top10CustomersRevenueSharePercent}%
                </div>
                <div className="text-xs text-slate-600 font-medium mt-1">
                  {formatUGX(report.concentration.top10RevenueUGX)} total realized
                </div>
              </div>
            </div>

            {/* Territory & Product Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-200">
              {/* Territory Distribution */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">Territory & District Concentration</h4>
                <div className="space-y-2.5">
                  {report.concentration.territoryConcentration.map((t) => (
                    <div key={t.territory} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-800">{t.territory} ({t.customerCount} accounts)</span>
                        <span className="font-bold text-slate-900">{formatUGX(t.revenueUGX)} ({t.sharePercent}%)</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${t.sharePercent}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Product Distribution */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">Broadcast Product Line Concentration</h4>
                <div className="space-y-2.5">
                  {report.concentration.productConcentration.map((p) => (
                    <div key={p.product} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-800">{p.product.replace(/_/g, ' ')}</span>
                        <span className="font-bold text-slate-900">{formatUGX(p.revenueUGX)} ({p.sharePercent}%)</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${p.sharePercent}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 5: STRATEGIC ACCOUNTS DECK */}
      {activeView === 'strategic' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-1">Boona FM Strategic Account Portfolio</h3>
            <p className="text-xs text-slate-500 mb-4">
              Designated strategic partners requiring Executive Station sponsorship, tailored rate-cards, and high-frequency campaign stewardship.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {strategicProfiles.map((p) => (
                <div key={p.customerId} className="bg-slate-50/80 border border-purple-200 rounded-xl p-4 relative">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="inline-block px-2.5 py-0.5 text-xs font-bold rounded-full bg-purple-100 text-purple-800 border border-purple-300">
                        {p.strategicAccountData.strategicTier.replace(/_/g, ' ')} • Score {p.strategicAccountData.strategicScore}/100
                      </span>
                      <h4 className="text-base font-bold text-slate-900 mt-2">{p.companyName}</h4>
                      <p className="text-xs text-slate-500">{p.district} • Assigned: {p.assignedSalesperson}</p>
                    </div>

                    <div className="text-right">
                      <div className="text-xs text-slate-500">Realized Revenue</div>
                      <div className="text-base font-bold text-purple-900">{formatUGX(p.totalHistoricalRevenueUGX)}</div>
                    </div>
                  </div>

                  {/* Strengths & Risks */}
                  <div className="mt-3.5 space-y-2 text-xs">
                    {p.strategicAccountData.strengths.length > 0 && (
                      <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                        <span className="font-bold text-emerald-800">Commercial Strengths: </span>
                        <span className="text-slate-700">{p.strategicAccountData.strengths.join(' ')}</span>
                      </div>
                    )}

                    {p.strategicAccountData.risks.length > 0 && (
                      <div className="bg-white p-2.5 rounded-lg border border-red-200">
                        <span className="font-bold text-red-800">Risk Factors: </span>
                        <span className="text-slate-700">{p.strategicAccountData.risks.join(' ')}</span>
                      </div>
                    )}

                    <div className="bg-white p-2.5 rounded-lg border border-indigo-200">
                      <span className="font-bold text-indigo-800">Management Attention: </span>
                      <span className="text-slate-700">{p.strategicAccountData.recommendedManagementAttention}</span>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between">
                    <div className="text-xs text-slate-500">
                      Estimated CLV: <span className="font-bold text-slate-900">{formatUGX(p.clv.estimatedCLV_UGX)}</span>
                    </div>

                    <button
                      onClick={() => handleOpenAiBrief(p)}
                      className="px-3 py-1.5 bg-purple-700 hover:bg-purple-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Executive AI Brief</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* AI STRATEGIC ACCOUNT ADVISOR MODAL */}
      {isAiModalOpen && selectedProfile && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-indigo-700 uppercase tracking-wider">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <span>AI Strategic Account Executive Brief</span>
                </div>
                <h3 className="text-xl font-bold text-slate-900 mt-1">{selectedProfile.companyName}</h3>
                <p className="text-xs text-slate-500">
                  {selectedProfile.district} • Realized Revenue: {formatUGX(selectedProfile.totalHistoricalRevenueUGX)}
                </p>
              </div>

              <button
                onClick={() => setIsAiModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingAi ? (
              <div className="py-12 text-center space-y-3">
                <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin mx-auto" />
                <p className="text-sm font-medium text-slate-600">Generating grounded strategic account brief...</p>
                <p className="text-xs text-slate-400">Synthesizing CLV projections, broadcast reach data, and retention priorities.</p>
              </div>
            ) : aiBrief ? (
              <div className="space-y-4 pt-4 text-sm">
                {/* Account Summary & Strategic Interpretation */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Account Summary</h4>
                  <p className="text-slate-800 leading-relaxed">{aiBrief.accountSummary}</p>

                  <div className="mt-3 pt-3 border-t border-slate-200">
                    <h5 className="text-xs font-bold text-indigo-900 uppercase tracking-wider mb-1">Strategic Interpretation</h5>
                    <p className="text-xs text-indigo-800">{aiBrief.strategicInterpretation}</p>
                  </div>
                </div>

                {/* Grounded Claims with Epistemic Labels */}
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Grounded Epistemic Claims</h4>
                  {aiBrief.claims.map((c, i) => (
                    <div key={i} className="text-xs flex items-start gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                          c.type === 'FACT'
                            ? 'bg-blue-100 text-blue-800'
                            : c.type === 'OBSERVATION'
                            ? 'bg-emerald-100 text-emerald-800'
                            : c.type === 'INFERENCE'
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        [{c.type}]
                      </span>
                      <div className="flex-1">
                        <div className="text-slate-800 font-medium">{c.statement}</div>
                        {c.groundingEvidence && (
                          <div className="text-[11px] text-slate-500 mt-0.5">Evidence: {c.groundingEvidence}</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Executive Talking Points */}
                {aiBrief.executiveTalkingPoints.length > 0 && (
                  <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-4">
                    <h4 className="text-xs font-bold text-indigo-900 uppercase tracking-wider mb-2">
                      Executive Pitch Talking Points (Western Uganda Context)
                    </h4>
                    <ul className="space-y-1.5 text-xs text-indigo-950">
                      {aiBrief.executiveTalkingPoints.map((tp, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-indigo-600 font-bold">•</span>
                          <span>{tp}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Account Review Agenda */}
                {aiBrief.accountReviewAgenda.length > 0 && (
                  <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      Proposed Executive Review Agenda
                    </h4>
                    <div className="space-y-2">
                      {aiBrief.accountReviewAgenda.map((ag, idx) => (
                        <div key={idx} className="flex items-center justify-between bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-xs">
                          <div>
                            <span className="font-bold text-slate-900">{ag.item}</span>
                            <div className="text-slate-500 text-[11px]">{ag.objective}</div>
                          </div>
                          <span className="font-semibold text-slate-600">{ag.durationMinutes} mins</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Disclaimer */}
                <div className="text-[11px] text-slate-400 text-center pt-2">
                  Advisory-only AI output • Epistemically grounded in authoritative Closed-Won and CRM health records.
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
