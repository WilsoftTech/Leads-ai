import React, { useState, useEffect, useMemo } from 'react';
import {
  TrendingUp,
  ShieldAlert,
  Repeat,
  Compass,
  Layers,
  Sparkles,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ArrowRight,
  RefreshCw,
  Award,
  Zap,
  Radio,
  Sliders,
  DollarSign,
  Building2,
  MapPin,
  FileText,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Plus,
  Play,
  Pause,
  XCircle,
  HelpCircle,
  BarChart3,
  Flame,
  Target,
  ShieldCheck,
  Calendar,
  Users,
} from 'lucide-react';
import {
  CommercialPortfolioStrategyReport,
  StrategicPriorityQueueItem,
  Executive306090Plan,
  TerritoryStrategySummary,
  ProductStrategySummary,
  GrowthLeverSummary,
  StrategicInitiative,
  StrategicScenarioSimulationResult,
  AIExecutiveStrategyBrief,
  StrategicPortfolioSegment,
  GrowthLeverType,
  TerritoryStrategyClassification,
  ProductStrategyClassification,
  StrategicInitiativeStatus,
  StrategicScenarioType,
  UserRole,
} from '../../types';
import {
  fetchCommercialPortfolioStrategy,
  fetchStrategicPriorityQueue,
  fetchStrategic306090Plan,
  fetchTerritoryStrategy,
  fetchProductStrategy,
  fetchGrowthLevers,
  runStrategicScenarioSimulation,
  fetchAIExecutiveStrategyBrief,
  fetchStrategicInitiatives,
  createStrategicInitiative,
  transitionStrategicInitiative,
} from '../../services/strategyApi';

interface CommercialStrategyModuleProps {
  currentUser?: {
    id: string;
    name: string;
    role: UserRole;
  };
}

export const CommercialStrategyModule: React.FC<CommercialStrategyModuleProps> = ({ currentUser }) => {
  const [activeSubTab, setActiveSubTab] = useState<
    'overview' | 'queue' | 'plan' | 'territories' | 'products' | 'levers' | 'simulator' | 'ai-advisor'
  >('overview');

  const [report, setReport] = useState<CommercialPortfolioStrategyReport | null>(null);
  const [queue, setQueue] = useState<StrategicPriorityQueueItem[]>([]);
  const [plan, setPlan] = useState<Executive306090Plan | null>(null);
  const [territories, setTerritories] = useState<TerritoryStrategySummary[]>([]);
  const [products, setProducts] = useState<ProductStrategySummary[]>([]);
  const [levers, setGrowthLevers] = useState<GrowthLeverSummary[]>([]);
  const [initiatives, setInitiatives] = useState<StrategicInitiative[]>([]);
  const [aiBrief, setAiBrief] = useState<AIExecutiveStrategyBrief | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Queue Filters
  const [queueSearch, setQueueSearch] = useState<string>('');
  const [segmentFilter, setSegmentFilter] = useState<string>('ALL');
  const [urgencyFilter, setUrgencyFilter] = useState<string>('ALL');
  const [selectedQueueItem, setSelectedQueueItem] = useState<StrategicPriorityQueueItem | null>(null);

  // Simulator State
  const [simulationType, setSimulationType] = useState<StrategicScenarioType>('BALANCED');
  const [retentionUplift, setRetentionUplift] = useState<number>(15);
  const [churnReduction, setChurnReduction] = useState<number>(25);
  const [expansionUplift, setExpansionUplift] = useState<number>(20);
  const [simulationResult, setSimulationResult] = useState<StrategicScenarioSimulationResult | null>(null);
  const [simulating, setSimulating] = useState<boolean>(false);

  // Initiative Modal & Transition State
  const [isNewInitiativeModalOpen, setIsNewInitiativeModalOpen] = useState<boolean>(false);
  const [newInitTitle, setNewInitTitle] = useState('');
  const [newInitHorizon, setNewInitHorizon] = useState<'NEXT_30_DAYS' | 'DAYS_31_60' | 'DAYS_61_90'>('NEXT_30_DAYS');
  const [newInitCategory, setNewInitCategory] = useState('RETENTION_DEFENSE');
  const [newInitExpectedUGX, setNewInitExpectedUGX] = useState<number>(5000000);
  const [newInitRiskUGX, setNewInitRiskUGX] = useState<number>(0);
  const [newInitRationale, setNewInitRationale] = useState('');
  const [newInitAction, setNewInitAction] = useState('');
  const [selectedInitiativeForTransition, setSelectedInitiativeForTransition] = useState<StrategicInitiative | null>(null);
  const [transitionRationale, setTransitionRationale] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const rep = await fetchCommercialPortfolioStrategy();
      setReport(rep);
      setQueue(rep.priorityQueue);
      setPlan(rep.plan306090);
      setTerritories(rep.territoryStrategies);
      setProducts(rep.productStrategies);
      setGrowthLevers(rep.growthLevers);
      setInitiatives(rep.initiatives);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to load strategy portfolio data' });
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

  const handleRunSimulation = async () => {
    try {
      setSimulating(true);
      const res = await runStrategicScenarioSimulation({
        scenarioType: simulationType,
        retentionUpliftPercent: retentionUplift,
        churnReductionPercent: churnReduction,
        expansionUpliftPercent: expansionUplift,
      });
      setSimulationResult(res);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Simulation run failed' });
    } finally {
      setSimulating(false);
    }
  };

  const handleFetchAiBrief = async () => {
    try {
      setLoading(true);
      const brief = await fetchAIExecutiveStrategyBrief();
      setAiBrief(brief);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to generate AI Strategy Brief' });
    } finally {
      setLoading(false);
    }
  };

  const handleCreateInitiative = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInitTitle.trim()) return;
    try {
      const created = await createStrategicInitiative({
        title: newInitTitle,
        horizon: newInitHorizon,
        strategicCategory: newInitCategory,
        expectedIncrementalRevenueUGX: newInitExpectedUGX,
        revenueAtRiskUGX: newInitRiskUGX,
        rationale: newInitRationale,
        requiredAction: newInitAction,
        ownerRole: currentUser?.role || 'SALES_MANAGER',
      });
      setInitiatives((prev) => [created, ...prev]);
      setIsNewInitiativeModalOpen(false);
      setNewInitTitle('');
      setNewInitRationale('');
      setNewInitAction('');
      setStatusMessage({ type: 'success', text: `Initiative "${created.title}" successfully created.` });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to create initiative' });
    }
  };

  const handleTransitionState = async (targetState: StrategicInitiativeStatus) => {
    if (!selectedInitiativeForTransition) return;
    try {
      const updated = await transitionStrategicInitiative(
        selectedInitiativeForTransition.id,
        targetState,
        transitionRationale
      );
      setInitiatives((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      setSelectedInitiativeForTransition(null);
      setTransitionRationale('');
      setStatusMessage({ type: 'success', text: `Initiative transitioned to ${targetState}.` });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Transition failed' });
    }
  };

  // Filtered Queue
  const filteredQueue = useMemo(() => {
    let result = [...queue];
    if (segmentFilter !== 'ALL') {
      result = result.filter((item) => item.strategyClassification === segmentFilter);
    }
    if (urgencyFilter !== 'ALL') {
      result = result.filter((item) => item.urgency === urgencyFilter);
    }
    if (queueSearch.trim()) {
      const q = queueSearch.toLowerCase();
      result = result.filter(
        (item) =>
          item.companyName.toLowerCase().includes(q) ||
          item.district.toLowerCase().includes(q) ||
          item.assignedSalesperson.toLowerCase().includes(q) ||
          item.primaryGrowthLever.toLowerCase().includes(q)
      );
    }
    return result;
  }, [queue, segmentFilter, urgencyFilter, queueSearch]);

  const getSegmentBadge = (seg: StrategicPortfolioSegment) => {
    switch (seg) {
      case 'DEFEND':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'RETAIN':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'ACCELERATE':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'EXPAND':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'DEVELOP':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'MONITOR':
        return 'bg-slate-100 text-slate-700 border-slate-200';
      case 'DEPRIORITIZE':
        return 'bg-zinc-100 text-zinc-600 border-zinc-200';
    }
  };

  const getStatusBadge = (status: StrategicInitiativeStatus) => {
    switch (status) {
      case 'ACTIVE':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'APPROVED':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'PROPOSED':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'PENDING_APPROVAL':
        return 'bg-indigo-100 text-indigo-800 border-indigo-200';
      case 'PAUSED':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'COMPLETED':
        return 'bg-teal-100 text-teal-800 border-teal-200';
      case 'CANCELLED':
        return 'bg-red-100 text-red-700 border-red-200';
      case 'DRAFT':
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header Banner & Executive KPIs */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-gradient-to-br from-indigo-600 to-indigo-800 text-white rounded-2xl shadow-sm">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">Commercial Portfolio Strategy</h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-indigo-100 text-indigo-800 border border-indigo-200">
                  Phase 14 Executive
                </span>
                {report?.reconciliation.isReconciled && (
                  <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    <ShieldCheck className="w-3.5 h-3.5" /> Reconciled
                  </span>
                )}
              </div>
              <p className="text-slate-500 text-xs font-medium mt-0.5">
                Deterministic growth planning, 30/60/90-day initiatives, territory intelligence & AI executive strategy
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh Data
            </button>
            <button
              onClick={() => setIsNewInitiativeModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Propose Initiative
            </button>
          </div>
        </div>

        {/* Global Executive Stats Grid */}
        {report && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-5">
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Realized Won</span>
              <span className="text-lg font-black text-slate-900 tracking-tight block mt-0.5">
                {report.metrics.totalRealizedRevenueUGX.toLocaleString()} <span className="text-xs font-normal text-slate-400">UGX</span>
              </span>
              <span className="text-[11px] font-semibold text-emerald-600 block mt-0.5">
                {report.metrics.activeCustomerCount} active advertiser(s)
              </span>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Revenue At Risk</span>
              <span className="text-lg font-black text-red-600 tracking-tight block mt-0.5">
                {report.metrics.totalRevenueAtRiskUGX.toLocaleString()} <span className="text-xs font-normal text-slate-400">UGX</span>
              </span>
              <span className="text-[11px] font-semibold text-red-500 block mt-0.5">
                {report.metrics.atRiskCustomerCount} vulnerable client(s)
              </span>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Expansion Potential</span>
              <span className="text-lg font-black text-indigo-600 tracking-tight block mt-0.5">
                {report.metrics.totalPotentialIncrementalRevenueUGX.toLocaleString()} <span className="text-xs font-normal text-slate-400">UGX</span>
              </span>
              <span className="text-[11px] font-semibold text-indigo-500 block mt-0.5">
                {report.metrics.expansionReadyCount} expansion-ready
              </span>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Pipeline Forecast</span>
              <span className="text-lg font-black text-amber-600 tracking-tight block mt-0.5">
                {report.metrics.totalForecastRevenueUGX.toLocaleString()} <span className="text-xs font-normal text-slate-400">UGX</span>
              </span>
              <span className="text-[11px] font-semibold text-slate-500 block mt-0.5">Open opportunities</span>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Portfolio CLV</span>
              <span className="text-lg font-black text-emerald-700 tracking-tight block mt-0.5">
                {report.metrics.totalPortfolioCLV_UGX.toLocaleString()} <span className="text-xs font-normal text-slate-400">UGX</span>
              </span>
              <span className="text-[11px] font-semibold text-slate-500 block mt-0.5">Predicted lifetime</span>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Strategic Accounts</span>
              <span className="text-lg font-black text-purple-700 tracking-tight block mt-0.5">
                {report.metrics.strategicAccountCount} <span className="text-xs font-normal text-slate-400">/ {report.metrics.totalCustomerCount}</span>
              </span>
              <span className="text-[11px] font-semibold text-purple-600 block mt-0.5">Tier 1 & Tier 2</span>
            </div>
          </div>
        )}

        {statusMessage && (
          <div
            className={`mt-4 p-3 rounded-xl text-xs font-bold flex items-center justify-between ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-800 border border-red-200'
            }`}
          >
            <span>{statusMessage.text}</span>
            <button onClick={() => setStatusMessage(null)} className="text-slate-400 hover:text-slate-600 font-bold">
              ✕
            </button>
          </div>
        )}
      </div>

      {/* 2. Subtabs Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 text-xs font-bold">
        {[
          { id: 'overview', label: 'Executive Overview', icon: BarChart3 },
          { id: 'queue', label: `Priority Queue (${queue.length})`, icon: Flame },
          { id: 'plan', label: `30/60/90 Growth Plan (${initiatives.length})`, icon: Calendar },
          { id: 'territories', label: `Territory Strategy (${territories.length})`, icon: MapPin },
          { id: 'products', label: `Product Portfolio (${products.length})`, icon: Radio },
          { id: 'levers', label: `Growth Levers (${levers.length})`, icon: Zap },
          { id: 'simulator', label: 'Scenario Simulator', icon: Sliders },
          { id: 'ai-advisor', label: 'AI Strategy Advisor', icon: Sparkles },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 3. Subtab Contents */}

      {/* SUBTAB 1: EXECUTIVE OVERVIEW */}
      {activeSubTab === 'overview' && report && (
        <div className="space-y-6">
          {/* Strategic Portfolio Segments Distribution */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-black text-slate-900">Strategic Portfolio Segmentation</h3>
                <p className="text-xs text-slate-500">Deterministic account allocation across 7 commercial postures</p>
              </div>
              <span className="text-xs font-bold text-slate-400">Total Accounts: {report.metrics.totalCustomerCount}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
              {(Object.keys(report.segmentationSummary) as StrategicPortfolioSegment[]).map((seg) => {
                const data = report.segmentationSummary[seg];
                return (
                  <div
                    key={seg}
                    onClick={() => {
                      setSegmentFilter(seg);
                      setActiveSubTab('queue');
                    }}
                    className="p-4 rounded-xl border border-slate-200 hover:border-indigo-400 hover:shadow-xs transition-all cursor-pointer bg-slate-50/50"
                  >
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-black border uppercase tracking-wider ${getSegmentBadge(seg)}`}>
                      {seg}
                    </span>
                    <span className="text-2xl font-black text-slate-900 block mt-2">{data.count}</span>
                    <div className="text-[11px] text-slate-500 mt-1 space-y-0.5 font-medium">
                      <div>Rev: {Math.round(data.revenueUGX / 1_000_000)}M</div>
                      {data.revenueAtRiskUGX > 0 && (
                        <div className="text-red-600 font-bold">Risk: {Math.round(data.revenueAtRiskUGX / 1_000_000)}M</div>
                      )}
                      {data.incrementalPotentialUGX > 0 && (
                        <div className="text-indigo-600 font-bold">Pot: {Math.round(data.incrementalPotentialUGX / 1_000_000)}M</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Core Growth Engines 2-Column */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Priority Queue Highlights */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Flame className="w-5 h-5 text-amber-500" />
                  <h3 className="text-base font-black text-slate-900">Top Strategic Priorities</h3>
                </div>
                <button
                  onClick={() => setActiveSubTab('queue')}
                  className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1"
                >
                  View Full Queue ({queue.length}) <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <div className="space-y-3">
                {queue.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      setSelectedQueueItem(item);
                      setActiveSubTab('queue');
                    }}
                    className="p-3.5 rounded-xl border border-slate-100 hover:border-indigo-200 hover:bg-indigo-50/20 transition-all cursor-pointer flex items-center justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-slate-900">{item.companyName}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getSegmentBadge(item.strategyClassification)}`}>
                          {item.strategyClassification}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-3">
                        <span>{item.district}</span>
                        <span>•</span>
                        <span>{item.realizedRevenueUGX.toLocaleString()} UGX Won</span>
                        {item.revenueAtRiskUGX > 0 && (
                          <span className="text-red-600 font-bold">• Risk: {item.revenueAtRiskUGX.toLocaleString()} UGX</span>
                        )}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-sm font-black text-indigo-600">{item.priorityScore} pts</div>
                      <span className="text-[10px] font-bold text-slate-400">Rank #{item.rank}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 30-Day Executive Horizon Summary */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-indigo-600" />
                  <h3 className="text-base font-black text-slate-900">Immediate 30-Day Focus</h3>
                </div>
                <button
                  onClick={() => setActiveSubTab('plan')}
                  className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1"
                >
                  View 30/60/90 Plan <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              {plan && (
                <div className="space-y-4">
                  <div className="p-4 bg-indigo-50/50 rounded-xl border border-indigo-100">
                    <span className="text-xs font-black text-indigo-900 block">{plan.next30Days.title}</span>
                    <p className="text-xs text-indigo-700 mt-1 font-medium">{plan.next30Days.focusTheme}</p>
                    <div className="flex items-center gap-4 mt-3 text-xs font-bold">
                      <span className="text-emerald-700">
                        Target Incremental: {plan.next30Days.targetIncrementalUGX.toLocaleString()} UGX
                      </span>
                      <span className="text-red-600">
                        Risk to Defend: {plan.next30Days.riskToDefendUGX.toLocaleString()} UGX
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                      Active 30-Day Initiatives ({plan.next30Days.initiatives.length})
                    </span>
                    {plan.next30Days.initiatives.map((init) => (
                      <div key={init.id} className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between">
                        <div>
                          <span className="text-xs font-bold text-slate-800">{init.title}</span>
                          <span className="text-[11px] text-slate-500 block">{init.requiredAction}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getStatusBadge(init.status)}`}>
                          {init.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: STRATEGIC PRIORITY QUEUE */}
      {activeSubTab === 'queue' && (
        <div className="space-y-4">
          {/* Controls bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-[280px]">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search customer, district, salesperson, or growth lever..."
                  value={queueSearch}
                  onChange={(e) => setQueueSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold">
                <Filter className="w-3.5 h-3.5 text-slate-500" />
                <span>Segment:</span>
                <select
                  value={segmentFilter}
                  onChange={(e) => setSegmentFilter(e.target.value)}
                  className="bg-transparent border-none text-slate-800 text-xs font-bold focus:outline-none cursor-pointer"
                >
                  <option value="ALL">All Segments</option>
                  <option value="DEFEND">DEFEND</option>
                  <option value="RETAIN">RETAIN</option>
                  <option value="ACCELERATE">ACCELERATE</option>
                  <option value="EXPAND">EXPAND</option>
                  <option value="DEVELOP">DEVELOP</option>
                  <option value="MONITOR">MONITOR</option>
                  <option value="DEPRIORITIZE">DEPRIORITIZE</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold">
                <span>Urgency:</span>
                <select
                  value={urgencyFilter}
                  onChange={(e) => setUrgencyFilter(e.target.value)}
                  className="bg-transparent border-none text-slate-800 text-xs font-bold focus:outline-none cursor-pointer"
                >
                  <option value="ALL">All Urgencies</option>
                  <option value="CRITICAL">CRITICAL</option>
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="LOW">LOW</option>
                </select>
              </div>
            </div>
          </div>

          {/* Priority Queue Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Rank & Score</th>
                    <th className="px-4 py-3">Account & Territory</th>
                    <th className="px-4 py-3">Classification</th>
                    <th className="px-4 py-3">Financial Profile (UGX)</th>
                    <th className="px-4 py-3">Growth Lever</th>
                    <th className="px-4 py-3">Recommended Play</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredQueue.map((item) => (
                    <tr key={item.id} className="hover:bg-indigo-50/20 transition-colors">
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center font-black text-[11px] text-slate-700">
                            #{item.rank}
                          </span>
                          <div>
                            <span className="font-black text-indigo-600 text-sm">{item.priorityScore}</span>
                            <span className="text-[10px] text-slate-400 block">/ 100 pts</span>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <span className="font-bold text-slate-900 block text-xs">{item.companyName}</span>
                        <span className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          {item.district} • {item.assignedSalesperson}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className={`px-2.5 py-1 rounded-md text-[10px] font-black border uppercase tracking-wider ${getSegmentBadge(item.strategyClassification)}`}>
                          {item.strategyClassification}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="space-y-0.5">
                          <div className="font-bold text-slate-800">
                            Won: {item.realizedRevenueUGX.toLocaleString()} UGX
                          </div>
                          {item.revenueAtRiskUGX > 0 && (
                            <div className="font-bold text-red-600 text-[11px]">
                              Risk: {item.revenueAtRiskUGX.toLocaleString()} UGX
                            </div>
                          )}
                          <div className="text-indigo-600 font-semibold text-[11px]">
                            Pot: +{item.incrementalRevenuePotentialUGX.toLocaleString()} UGX
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-100 text-[11px] font-bold">
                          {item.primaryGrowthLever}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 max-w-xs">
                        <p className="text-[11px] text-slate-600 line-clamp-2">{item.recommendedAction}</p>
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          onClick={() => setSelectedQueueItem(item)}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-indigo-600 hover:text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detail Drawer / Modal for selected item */}
          {selectedQueueItem && (
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-black text-slate-900">{selectedQueueItem.companyName}</h3>
                      <span className={`px-2.5 py-0.5 rounded text-xs font-black border ${getSegmentBadge(selectedQueueItem.strategyClassification)}`}>
                        {selectedQueueItem.strategyClassification}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{selectedQueueItem.district} • Assigned to {selectedQueueItem.assignedSalesperson}</p>
                  </div>
                  <button onClick={() => setSelectedQueueItem(null)} className="text-slate-400 hover:text-slate-600 font-bold text-lg">
                    ✕
                  </button>
                </div>

                {/* Score Breakdown */}
                <div>
                  <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Deterministic Score Breakdown (Total: {selectedQueueItem.priorityScore}/100)</h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-[10px] text-slate-500 block">Realized Rev (15%)</span>
                      <span className="font-bold text-slate-900">{selectedQueueItem.scoreBreakdown.realizedRevenueScore} pts</span>
                    </div>
                    <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-[10px] text-slate-500 block">CLV (15%)</span>
                      <span className="font-bold text-slate-900">{selectedQueueItem.scoreBreakdown.clvScore} pts</span>
                    </div>
                    <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-[10px] text-slate-500 block">Health/Risk (15%)</span>
                      <span className="font-bold text-slate-900">{selectedQueueItem.scoreBreakdown.healthRiskScore} pts</span>
                    </div>
                    <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-[10px] text-slate-500 block">Expansion (15%)</span>
                      <span className="font-bold text-slate-900">{selectedQueueItem.scoreBreakdown.expansionPotentialScore} pts</span>
                    </div>
                  </div>
                </div>

                {/* Supporting Evidence */}
                <div>
                  <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Supporting Commercial Evidence</h4>
                  <ul className="space-y-1.5">
                    {selectedQueueItem.supportingEvidence.map((ev, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                        <span>{ev}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Resource Allocation */}
                <div className="p-4 bg-indigo-50/50 rounded-xl border border-indigo-100 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-indigo-900">Recommended Executive Action</span>
                    <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded text-[10px] font-bold">
                      {selectedQueueItem.resourceAllocation.safetyLevel}
                    </span>
                  </div>
                  <p className="text-xs text-indigo-800 font-medium">{selectedQueueItem.resourceAllocation.description}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: 30/60/90-DAY GROWTH PLAN */}
      {activeSubTab === 'plan' && plan && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Horizon 1: Next 30 Days */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-800 uppercase tracking-wider">
                  Next 30 Days
                </span>
                <h3 className="text-sm font-black text-slate-900 mt-2">{plan.next30Days.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{plan.next30Days.focusTheme}</p>
              </div>

              <div className="space-y-3">
                {plan.next30Days.initiatives.map((init) => (
                  <div key={init.id} className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{init.title}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getStatusBadge(init.status)}`}>
                        {init.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 line-clamp-2">{init.rationale}</p>
                    <div className="text-[11px] font-bold text-emerald-700">
                      Target: +{init.expectedIncrementalRevenueUGX.toLocaleString()} UGX
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-200/50">
                      <span className="text-[10px] text-slate-400 font-semibold">{init.ownerRole}</span>
                      <button
                        onClick={() => setSelectedInitiativeForTransition(init)}
                        className="text-[11px] font-bold text-indigo-600 hover:underline"
                      >
                        Manage State
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Horizon 2: Days 31-60 */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-purple-100 text-purple-800 uppercase tracking-wider">
                  Days 31 - 60
                </span>
                <h3 className="text-sm font-black text-slate-900 mt-2">{plan.days31to60.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{plan.days31to60.focusTheme}</p>
              </div>

              <div className="space-y-3">
                {plan.days31to60.initiatives.map((init) => (
                  <div key={init.id} className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{init.title}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getStatusBadge(init.status)}`}>
                        {init.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 line-clamp-2">{init.rationale}</p>
                    <div className="text-[11px] font-bold text-emerald-700">
                      Target: +{init.expectedIncrementalRevenueUGX.toLocaleString()} UGX
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-200/50">
                      <span className="text-[10px] text-slate-400 font-semibold">{init.ownerRole}</span>
                      <button
                        onClick={() => setSelectedInitiativeForTransition(init)}
                        className="text-[11px] font-bold text-indigo-600 hover:underline"
                      >
                        Manage State
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Horizon 3: Days 61-90 */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-800 uppercase tracking-wider">
                  Days 61 - 90
                </span>
                <h3 className="text-sm font-black text-slate-900 mt-2">{plan.days61to90.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{plan.days61to90.focusTheme}</p>
              </div>

              <div className="space-y-3">
                {plan.days61to90.initiatives.map((init) => (
                  <div key={init.id} className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{init.title}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getStatusBadge(init.status)}`}>
                        {init.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 line-clamp-2">{init.rationale}</p>
                    <div className="text-[11px] font-bold text-emerald-700">
                      Target: +{init.expectedIncrementalRevenueUGX.toLocaleString()} UGX
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-200/50">
                      <span className="text-[10px] text-slate-400 font-semibold">{init.ownerRole}</span>
                      <button
                        onClick={() => setSelectedInitiativeForTransition(init)}
                        className="text-[11px] font-bold text-indigo-600 hover:underline"
                      >
                        Manage State
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Initiative State Transition Modal */}
          {selectedInitiativeForTransition && (
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-black text-slate-900">Governance State Transition</h3>
                  <button onClick={() => setSelectedInitiativeForTransition(null)} className="text-slate-400 hover:text-slate-600 font-bold">
                    ✕
                  </button>
                </div>

                <div>
                  <span className="text-xs font-bold text-slate-700">{selectedInitiativeForTransition.title}</span>
                  <p className="text-xs text-slate-500">Current Status: <span className="font-bold text-indigo-600">{selectedInitiativeForTransition.status}</span></p>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">Audit Rationale:</label>
                  <input
                    type="text"
                    value={transitionRationale}
                    onChange={(e) => setTransitionRationale(e.target.value)}
                    placeholder="Enter approval/rejection rationale..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  {selectedInitiativeForTransition.status === 'PROPOSED' && (
                    <>
                      <button
                        onClick={() => handleTransitionState('PENDING_APPROVAL')}
                        className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold"
                      >
                        Submit for Approval
                      </button>
                      <button
                        onClick={() => handleTransitionState('CANCELLED')}
                        className="px-3 py-1.5 bg-red-100 text-red-700 rounded-lg text-xs font-bold"
                      >
                        Cancel
                      </button>
                    </>
                  )}

                  {selectedInitiativeForTransition.status === 'PENDING_APPROVAL' && (
                    <>
                      <button
                        onClick={() => handleTransitionState('APPROVED')}
                        className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold"
                      >
                        Approve Initiative
                      </button>
                      <button
                        onClick={() => handleTransitionState('PROPOSED')}
                        className="px-3 py-1.5 bg-slate-200 text-slate-700 rounded-lg text-xs font-bold"
                      >
                        Request Changes
                      </button>
                    </>
                  )}

                  {selectedInitiativeForTransition.status === 'APPROVED' && (
                    <button
                      onClick={() => handleTransitionState('ACTIVE')}
                      className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold"
                    >
                      Launch (Active)
                    </button>
                  )}

                  {selectedInitiativeForTransition.status === 'ACTIVE' && (
                    <>
                      <button
                        onClick={() => handleTransitionState('PAUSED')}
                        className="px-3 py-1.5 bg-amber-600 text-white rounded-lg text-xs font-bold"
                      >
                        Pause
                      </button>
                      <button
                        onClick={() => handleTransitionState('COMPLETED')}
                        className="px-3 py-1.5 bg-teal-600 text-white rounded-lg text-xs font-bold"
                      >
                        Mark Completed
                      </button>
                    </>
                  )}

                  {selectedInitiativeForTransition.status === 'PAUSED' && (
                    <button
                      onClick={() => handleTransitionState('ACTIVE')}
                      className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold"
                    >
                      Resume (Active)
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 4: TERRITORY STRATEGY */}
      {activeSubTab === 'territories' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <div>
            <h3 className="text-base font-black text-slate-900">Western Uganda Territory Strategy Matrix</h3>
            <p className="text-xs text-slate-500">Commercial market penetration, revenue concentration and expansion targets</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {territories.map((t) => (
              <div key={t.district} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-indigo-600" />
                    <span className="font-black text-slate-900 text-sm">{t.district}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-black bg-indigo-100 text-indigo-800 uppercase">
                    {t.strategicClassification}
                  </span>
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Realized Won:</span>
                    <span className="font-bold text-slate-900">{t.realizedRevenueUGX.toLocaleString()} UGX</span>
                  </div>
                  {t.revenueAtRiskUGX > 0 && (
                    <div className="flex justify-between text-red-600 font-bold">
                      <span>Revenue at Risk:</span>
                      <span>{t.revenueAtRiskUGX.toLocaleString()} UGX</span>
                    </div>
                  )}
                  <div className="flex justify-between text-indigo-600 font-bold">
                    <span>Expansion Potential:</span>
                    <span>+{t.expansionPotentialUGX.toLocaleString()} UGX</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Active Accounts:</span>
                    <span>{t.activeCustomerCount} / {t.customerCount}</span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-600 font-medium bg-white p-2.5 rounded-lg border border-slate-100">
                  {t.recommendedStrategy}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 5: PRODUCT PORTFOLIO */}
      {activeSubTab === 'products' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <div>
            <h3 className="text-base font-black text-slate-900">Commercial Broadcast Product Strategy</h3>
            <p className="text-xs text-slate-500">Portfolio analysis across spots, sponsorships, Outside Broadcasts, and digital combos</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map((p) => (
              <div key={String(p.product)} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-black text-slate-900 text-xs truncate max-w-[200px]">{String(p.product)}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-black bg-purple-100 text-purple-800 uppercase">
                    {p.strategicClassification}
                  </span>
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Realized Revenue:</span>
                    <span className="font-bold text-slate-900">{p.realizedRevenueUGX.toLocaleString()} UGX</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Avg Deal Size:</span>
                    <span className="font-bold text-slate-900">{p.averageDealValueUGX.toLocaleString()} UGX</span>
                  </div>
                  <div className="flex justify-between text-indigo-600 font-bold">
                    <span>Penetration Rate:</span>
                    <span>{p.penetrationRate}% ({p.customerAdoptionCount} clients)</span>
                  </div>
                </div>

                <div className="space-y-1">
                  {p.strategicRecommendations.map((rec, idx) => (
                    <div key={idx} className="text-[11px] text-slate-600 flex items-start gap-1.5">
                      <ChevronRight className="w-3 h-3 text-indigo-500 mt-0.5 shrink-0" />
                      <span>{rec}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 6: GROWTH LEVERS */}
      {activeSubTab === 'levers' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <div>
            <h3 className="text-base font-black text-slate-900">10 Core Growth Levers Analysis</h3>
            <p className="text-xs text-slate-500">Addressable client accounts, confidence scores, and commercial execution playbooks</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {levers.map((lever) => (
              <div key={lever.lever} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-black text-slate-900 text-sm">{lever.label}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-black bg-indigo-100 text-indigo-800">
                    Confidence: {lever.confidenceScore}%
                  </span>
                </div>

                <p className="text-xs text-slate-600">{lever.description}</p>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 bg-white rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 block">Addressable Clients</span>
                    <span className="font-bold text-slate-900">{lever.addressableAccountsCount} accounts</span>
                  </div>
                  <div className="p-2 bg-white rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 block">Incremental Upside</span>
                    <span className="font-bold text-emerald-700">+{lever.potentialIncrementalRevenueUGX.toLocaleString()} UGX</span>
                  </div>
                </div>

                <div className="p-2.5 bg-indigo-50/50 rounded-lg border border-indigo-100 text-[11px] text-indigo-900 font-medium">
                  <span className="font-bold">Execution Playbook: </span>
                  {lever.recommendedPlaybook}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 7: SCENARIO SIMULATOR */}
      {activeSubTab === 'simulator' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
            <div>
              <h3 className="text-base font-black text-slate-900">Strategic Scenario Simulator (Read-Only Ephemeral)</h3>
              <p className="text-xs text-slate-500">Test commercial strategy variations without mutating CRM or production records</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Scenario Type:</label>
                <select
                  value={simulationType}
                  onChange={(e) => setSimulationType(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  <option value="BALANCED">Balanced Portfolio Growth</option>
                  <option value="RETENTION_FIRST">Retention & Renewal Defense</option>
                  <option value="EXPANSION_FIRST">Aggressive Whitespace Expansion</option>
                  <option value="TERRITORY_GROWTH">Territory Expansion (Greater Western UG)</option>
                  <option value="PRODUCT_CROSS_SELL">Broadcast & Digital Bundling</option>
                  <option value="DEFENSIVE">Defensive High-Risk Interventions</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Churn Reduction (%): {churnReduction}%</label>
                <input
                  type="range"
                  min="0"
                  max="50"
                  step="5"
                  value={churnReduction}
                  onChange={(e) => setChurnReduction(Number(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Expansion Uplift (%): {expansionUplift}%</label>
                <input
                  type="range"
                  min="0"
                  max="50"
                  step="5"
                  value={expansionUplift}
                  onChange={(e) => setExpansionUplift(Number(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              <div className="flex items-end">
                <button
                  onClick={handleRunSimulation}
                  disabled={simulating}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" />
                  {simulating ? 'Simulating...' : 'Run Scenario'}
                </button>
              </div>
            </div>
          </div>

          {/* Simulation Results Display */}
          {simulationResult && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-black bg-indigo-100 text-indigo-800 uppercase">
                    Simulation Output: {simulationResult.scenarioType}
                  </span>
                  <h4 className="text-base font-black text-slate-900 mt-1">Projected Portfolio Impact</h4>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-slate-400">Net Portfolio Growth</span>
                  <span className="text-lg font-black text-emerald-600 block">+{simulationResult.deltas.percentageGrowth}%</span>
                </div>
              </div>

              {/* Baseline vs Simulated Comparison */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                  <span className="text-xs text-slate-500 font-bold">Realized Revenue (Invariant)</span>
                  <div className="text-base font-black text-slate-900">
                    {simulationResult.simulated.realizedRevenueUGX.toLocaleString()} UGX
                  </div>
                  <span className="text-[10px] text-slate-400">Maintains 100% Closed-Won invariant</span>
                </div>

                <div className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-100 space-y-1">
                  <span className="text-xs text-emerald-800 font-bold">Simulated Incremental Upside</span>
                  <div className="text-base font-black text-emerald-700">
                    +{simulationResult.deltas.incrementalUpliftUGX.toLocaleString()} UGX
                  </div>
                  <span className="text-[10px] text-emerald-600">Cross-sell and upsell expansion</span>
                </div>

                <div className="p-4 bg-purple-50/50 rounded-xl border border-purple-100 space-y-1">
                  <span className="text-xs text-purple-800 font-bold">Risk Mitigated</span>
                  <div className="text-base font-black text-purple-700">
                    {simulationResult.deltas.riskMitigationUGX.toLocaleString()} UGX
                  </div>
                  <span className="text-[10px] text-purple-600">Saved renewal revenue</span>
                </div>
              </div>

              {/* Key Assumptions */}
              <div>
                <h5 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Scenario Assumptions</h5>
                <ul className="space-y-1.5">
                  {simulationResult.keyAssumptions.map((assump, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                      <ChevronRight className="w-3.5 h-3.5 text-indigo-600 mt-0.5 shrink-0" />
                      <span>{assump}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 8: AI EXECUTIVE STRATEGY ADVISOR */}
      {activeSubTab === 'ai-advisor' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-xl">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">AI Executive Strategy Brief</h3>
                <p className="text-xs text-slate-500">Grounded, non-mutating strategic advisory with epistemic claim tagging</p>
              </div>
            </div>

            <button
              onClick={handleFetchAiBrief}
              disabled={loading}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              Generate AI Brief
            </button>
          </div>

          {aiBrief ? (
            <div className="space-y-6">
              {/* Epistemic Claims */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Grounded Epistemic Claims</span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {aiBrief.claims.map((claim, idx) => (
                    <div key={idx} className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                          claim.type === 'FACT' ? 'bg-emerald-100 text-emerald-800' :
                          claim.type === 'OBSERVATION' ? 'bg-blue-100 text-blue-800' :
                          claim.type === 'INFERENCE' ? 'bg-purple-100 text-purple-800' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          [{claim.type}]
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-900">{claim.statement}</p>
                      {claim.groundingEvidence && (
                        <p className="text-[11px] text-slate-500 italic">{claim.groundingEvidence}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Trade-off Analysis */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Commercial Trade-Off Analysis</span>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {aiBrief.tradeOffAnalysis.map((to, idx) => (
                    <div key={idx} className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-2">
                      <span className="text-xs font-black text-slate-900 block">{to.lever}</span>
                      <div className="text-[11px] text-emerald-700 font-semibold">
                        <span className="font-bold">Upside: </span>{to.upside}
                      </div>
                      <div className="text-[11px] text-red-600 font-medium">
                        <span className="font-bold">Downside Risk: </span>{to.downsideRisk}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Executive Meeting Agenda */}
              <div className="p-4 bg-indigo-50/40 rounded-xl border border-indigo-100 space-y-3">
                <span className="text-xs font-black text-indigo-950 block">Recommended Executive Standup Agenda</span>
                <div className="space-y-2">
                  {aiBrief.executiveMeetingAgenda.map((ag, idx) => (
                    <div key={idx} className="p-2.5 bg-white rounded-lg border border-indigo-100 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-slate-900">{ag.item}</span>
                        <span className="text-[11px] text-slate-500 block">{ag.objective}</span>
                      </div>
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-bold">
                        {ag.durationMinutes} min
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-slate-400 text-xs font-medium">
              Click &quot;Generate AI Brief&quot; to synthesize portfolio strategy insights with grounded epistemic claims.
            </div>
          )}
        </div>
      )}

      {/* 4. Propose Initiative Modal */}
      {isNewInitiativeModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateInitiative} className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900">Propose Strategic Initiative</h3>
              <button type="button" onClick={() => setIsNewInitiativeModalOpen(false)} className="text-slate-400 hover:text-slate-600 font-bold">
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Initiative Title *</label>
                <input
                  type="text"
                  required
                  value={newInitTitle}
                  onChange={(e) => setNewInitTitle(e.target.value)}
                  placeholder="e.g., Agricultural Prime Sponsorship Package Q3"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Horizon</label>
                  <select
                    value={newInitHorizon}
                    onChange={(e) => setNewInitHorizon(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                  >
                    <option value="NEXT_30_DAYS">Next 30 Days</option>
                    <option value="DAYS_31_60">Days 31 - 60</option>
                    <option value="DAYS_61_90">Days 61 - 90</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Target Revenue (UGX)</label>
                  <input
                    type="number"
                    value={newInitExpectedUGX}
                    onChange={(e) => setNewInitExpectedUGX(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Commercial Rationale</label>
                <textarea
                  rows={2}
                  value={newInitRationale}
                  onChange={(e) => setNewInitRationale(e.target.value)}
                  placeholder="Explain why this initiative will generate incremental revenue..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Required Sales Action</label>
                <input
                  type="text"
                  value={newInitAction}
                  onChange={(e) => setNewInitAction(e.target.value)}
                  placeholder="e.g., Dispatch 1-page rate card to Mbarara dairy processors"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsNewInitiativeModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                Submit Proposal
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
