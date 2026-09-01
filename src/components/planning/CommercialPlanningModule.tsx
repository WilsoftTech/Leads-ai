import React, { useState, useEffect } from 'react';
import {
  Target,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Compass,
  Layers,
  Sparkles,
  Search,
  Filter,
  BarChart3,
  Calendar,
  Users,
  Building2,
  MapPin,
  HelpCircle,
  Award,
  DollarSign,
  Briefcase,
  Sliders,
  Check,
  X,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  RefreshCw,
  Plus,
  Radio,
  FileText,
  PieChart,
  Activity,
  Zap,
  ShieldCheck,
} from 'lucide-react';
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
  UserRole,
} from '../../types';
import {
  fetchCommercialPlanningOverview,
  fetchCommercialPlanningBrief,
  createCommercialPlanSnapshot,
} from '../../services/planningApi';

interface CommercialPlanningModuleProps {
  currentUser?: {
    id: string;
    name: string;
    role: UserRole;
  };
  onNavigateTab?: (tab: string) => void;
}

export const CommercialPlanningModule: React.FC<CommercialPlanningModuleProps> = ({
  currentUser,
  onNavigateTab,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<
    | 'overview'
    | 'allocations'
    | 'capacity'
    | 'budget'
    | 'scenarios'
    | 'brief'
    | 'snapshots'
  >('overview');

  const [period, setPeriod] = useState<ForecastPeriodType>('THIS_MONTH');
  const [targetQuotaInputUGX, setTargetQuotaInputUGX] = useState<number>(60_000_000);
  const [allocationMethod, setAllocationMethod] = useState<TargetAllocationMethod>('HISTORICAL_REVENUE_WEIGHTED');
  const [data, setData] = useState<CommercialPlanningOverview | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [generatingBrief, setGeneratingBrief] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Sub-tab specific filters
  const [allocationTier, setAllocationTier] = useState<'territory' | 'product' | 'salesperson' | 'strategicAccounts'>('territory');
  const [territorySearch, setTerritorySearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [repSearch, setRepSearch] = useState('');

  // Snapshot modal
  const [isSnapshotModalOpen, setIsSnapshotModalOpen] = useState(false);
  const [snapshotNotes, setSnapshotNotes] = useState('');
  const [creatingSnapshot, setCreatingSnapshot] = useState(false);

  // Load planning data
  const loadData = async (targetRev?: number, allocMethod?: TargetAllocationMethod) => {
    try {
      setLoading(true);
      const overview = await fetchCommercialPlanningOverview({
        period,
        targetRevenueUGX: targetRev || targetQuotaInputUGX,
        allocationMethod: allocMethod || allocationMethod,
      });
      setData(overview);
      if (overview.requirements?.targetRevenueUGX) {
        setTargetQuotaInputUGX(overview.requirements.targetRevenueUGX);
      }
    } catch (err: any) {
      console.error('[Commercial Planning Load Error]', err);
      setStatusMessage({ type: 'error', text: err.message || 'Failed to load commercial planning overview.' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [period]);

  const handleApplyTargetChange = () => {
    loadData(targetQuotaInputUGX, allocationMethod);
    setStatusMessage({ type: 'success', text: `Target re-calculated to UGX ${targetQuotaInputUGX.toLocaleString()} with ${allocationMethod.replace(/_/g, ' ')}.` });
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData(targetQuotaInputUGX, allocationMethod);
    setStatusMessage({ type: 'success', text: 'Commercial planning state refreshed.' });
    setTimeout(() => setStatusMessage(null), 3000);
  };

  const handleGenerateBrief = async () => {
    try {
      setGeneratingBrief(true);
      const brief = await fetchCommercialPlanningBrief({ period, refresh: true });
      if (data) {
        setData({ ...data, aiBrief: brief });
      }
      setStatusMessage({ type: 'success', text: 'AI Commercial Planning Brief generated successfully.' });
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to generate planning brief.' });
    } finally {
      setGeneratingBrief(false);
    }
  };

  const handleCreateSnapshot = async () => {
    if (!data) return;
    try {
      setCreatingSnapshot(true);
      const req = data.requirements;
      await createCommercialPlanSnapshot({
        period,
        status: 'ACTIVE',
        targetRevenueUGX: req.targetRevenueUGX,
        realizedRevenueUGX: req.realizedRevenueUGX,
        forecastRevenueUGX: req.forecastRevenueUGX,
        projectedGapUGX: req.remainingGapUGX,
        requiredPipelineUGX: req.requiredPipelineUGX,
        totalCapacityUGX: data.capacity.totalSalesCapacityUGX,
        totalBudgetUGX: data.budget.totalCommercialBudgetUGX,
        notes: snapshotNotes,
      });
      setIsSnapshotModalOpen(false);
      setSnapshotNotes('');
      await loadData();
      setStatusMessage({ type: 'success', text: 'Commercial Plan Snapshot successfully recorded.' });
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to create plan snapshot.' });
    } finally {
      setCreatingSnapshot(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px] space-y-4">
        <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm font-medium text-slate-600">Loading Commercial Planning & Budget Allocation Engine...</p>
      </div>
    );
  }

  const req = data?.requirements;
  const alloc = data?.allocations;
  const cap = data?.capacity;
  const bgt = data?.budget;
  const scen = data?.scenarios;
  const brief = data?.aiBrief;
  const snap = data?.snapshots;

  return (
    <div className="space-y-6">
      {/* Top Header & Interactive Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                Phase 17
              </span>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                <Target className="w-6 h-6 text-emerald-600" />
                Commercial Planning, Budget Allocation & Growth Optimization
              </h1>
            </div>
            <p className="text-xs text-slate-500">
              Deterministic management decision-support layer orchestrating revenue targets, capacity limits, territory/product allocations, and ROAS.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Period Selector */}
            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
              {(['THIS_MONTH', 'THIS_QUARTER', 'THIS_YEAR'] as ForecastPeriodType[]).map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                    period === p ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {p === 'THIS_MONTH' ? 'This Month' : p === 'THIS_QUARTER' ? 'This Quarter' : 'This Year'}
                </button>
              ))}
            </div>

            {/* Target Quota Input & Apply */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
              <span className="text-xs font-medium text-slate-500">Target UGX:</span>
              <input
                type="number"
                step="1000000"
                value={targetQuotaInputUGX}
                onChange={(e) => setTargetQuotaInputUGX(Number(e.target.value))}
                className="w-28 text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded px-2 py-1 focus:outline-emerald-500"
              />
              <button
                onClick={handleApplyTargetChange}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium px-2.5 py-1 rounded transition-all"
                title="Recalculate allocations with new target"
              >
                Apply
              </button>
            </div>

            {/* Snapshot CTA Button */}
            <button
              onClick={() => setIsSnapshotModalOpen(true)}
              className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-all shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              Save Snapshot
            </button>

            {/* Refresh */}
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="p-1.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200 transition-all"
              title="Refresh Planning Data"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Status Message */}
        {statusMessage && (
          <div
            className={`mt-4 p-3 rounded-lg text-xs flex items-center gap-2 ${
              statusMessage.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {statusMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            {statusMessage.text}
          </div>
        )}

        {/* Financial Invariant & Strict Reconciliation Strip */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-800">
              <ShieldCheck className="w-3 h-3 mr-1" />
              100% Strictly Reconciled
            </span>
            <span className="text-slate-600">
              Parent Target: <strong className="text-slate-900">UGX {req?.targetRevenueUGX.toLocaleString()}</strong>
            </span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-600">
              Territories: <strong className="text-emerald-700">UGX {alloc?.reconciliation.sumTerritoryTargetsUGX.toLocaleString()}</strong> (Δ {alloc?.reconciliation.territoryDiscrepancyUGX} UGX)
            </span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-600">
              Products: <strong className="text-emerald-700">UGX {alloc?.reconciliation.sumProductTargetsUGX.toLocaleString()}</strong> (Δ {alloc?.reconciliation.productDiscrepancyUGX} UGX)
            </span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-600">
              Reps: <strong className="text-emerald-700">UGX {alloc?.reconciliation.sumSalespersonTargetsUGX.toLocaleString()}</strong> (Δ {alloc?.reconciliation.salespersonDiscrepancyUGX} UGX)
            </span>
          </div>

          <div className="flex items-center gap-2 text-slate-500">
            <span>Trajectory:</span>
            <span
              className={`font-semibold px-2 py-0.5 rounded text-[11px] ${
                req?.attainmentTrajectory === 'AHEAD_OF_TARGET'
                  ? 'bg-emerald-100 text-emerald-800'
                  : req?.attainmentTrajectory === 'ON_TRACK'
                  ? 'bg-blue-100 text-blue-800'
                  : req?.attainmentTrajectory === 'MODERATE_LAG'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-rose-100 text-rose-800'
              }`}
            >
              {req?.attainmentTrajectory.replace(/_/g, ' ')}
            </span>
          </div>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex items-center border-b border-slate-200 overflow-x-auto gap-1 text-sm font-medium">
        {[
          { id: 'overview', label: 'Requirements & Pacing', icon: BarChart3 },
          { id: 'allocations', label: 'Multi-Tier Target Allocations', icon: Layers },
          { id: 'capacity', label: 'Sales Capacity & Headcount', icon: Users },
          { id: 'budget', label: 'Commercial Budget & ROAS', icon: DollarSign },
          { id: 'scenarios', label: 'Growth Scenarios & Sensitivity', icon: TrendingUp },
          { id: 'brief', label: 'AI Advisor Brief', icon: Sparkles },
          { id: 'snapshots', label: 'Plan Version History', icon: Clock },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-3 border-b-2 font-medium transition-all whitespace-nowrap ${
                isActive
                  ? 'border-emerald-600 text-emerald-700 font-semibold bg-emerald-50/40 rounded-t-lg'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-emerald-600' : 'text-slate-400'}`} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ========================================================================= */}
      {/* 1. OVERVIEW & REQUIREMENTS WATERFALL TAB */}
      {/* ========================================================================= */}
      {activeSubTab === 'overview' && req && (
        <div className="space-y-6">
          {/* Key Pacing Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
                <span>Target vs Realized</span>
                <Target className="w-4 h-4 text-slate-400" />
              </div>
              <div className="text-xl font-bold text-slate-900">
                UGX {req.realizedRevenueUGX.toLocaleString()}
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Target: UGX {req.targetRevenueUGX.toLocaleString()}</span>
                <span className="font-semibold text-emerald-600">{req.attainmentPercent.toFixed(1)}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-emerald-600 h-2 rounded-full transition-all"
                  style={{ width: `${Math.min(100, req.attainmentPercent)}%` }}
                />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
                <span>Forecast Attainment</span>
                <TrendingUp className="w-4 h-4 text-blue-500" />
              </div>
              <div className="text-xl font-bold text-slate-900">
                UGX {req.forecastRevenueUGX.toLocaleString()}
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Remaining Gap: UGX {req.remainingGapUGX.toLocaleString()}</span>
                <span className="font-semibold text-blue-600">{req.forecastAttainmentPercent.toFixed(1)}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all"
                  style={{ width: `${Math.min(100, req.forecastAttainmentPercent)}%` }}
                />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
                <span>Required Pipeline</span>
                <Compass className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-xl font-bold text-slate-900">
                UGX {req.requiredPipelineUGX.toLocaleString()}
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Active Pipe: UGX {req.activePipelineUGX.toLocaleString()}</span>
                <span className="font-semibold text-indigo-600">{req.pipelineCoverageRatio.toFixed(2)}x Coverage</span>
              </div>
              <div className="text-[11px] text-slate-500">
                Required ratio: <strong>{req.requiredPipelineCoverageRatio.toFixed(2)}x</strong> (based on {req.historicalWinRatePercent.toFixed(1)}% win rate)
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
                <span>Run-Rate Pacing</span>
                <Activity className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-xl font-bold text-slate-900">
                UGX {req.dailyActualRunRateUGX.toLocaleString()} <span className="text-xs font-normal text-slate-500">/ day</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Required: UGX {req.dailyRequiredRunRateUGX.toLocaleString()} / day</span>
                <span className="text-slate-500">{req.daysElapsedInPeriod} / {req.totalDaysInPeriod} days</span>
              </div>
              <div className="text-[11px] text-slate-500">
                Projected Period End: <strong className="text-slate-900">UGX {req.projectedPeriodEndRevenueUGX.toLocaleString()}</strong> ({req.projectedPeriodAttainmentPercent.toFixed(1)}%)
              </div>
            </div>
          </div>

          {/* Mathematical Requirements Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Deterministic Deal & Conversion Requirements
              </h3>
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="text-slate-600 font-medium">Historical Win Rate vs Required Win Rate</span>
                  <span className="font-semibold text-slate-900">
                    {req.historicalWinRatePercent.toFixed(1)}% <span className="text-slate-400">vs</span> <strong className="text-indigo-600">{req.requiredWinRatePercent.toFixed(1)}%</strong>
                  </span>
                </div>

                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="text-slate-600 font-medium">Historical Average Deal Size</span>
                  <span className="font-semibold text-slate-900">
                    UGX {req.historicalAverageDealSizeUGX.toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="text-slate-600 font-medium">Deals Won to Date vs Remaining Wins Needed</span>
                  <span className="font-semibold text-slate-900">
                    {req.currentWonCount} won <span className="text-slate-400">+</span> <strong className="text-emerald-700">{req.remainingWinsCount} required wins</strong>
                  </span>
                </div>

                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="text-slate-600 font-medium">Total Closed Deals Required for Quota</span>
                  <span className="font-semibold text-slate-900">
                    {req.requiredWinsCount} won deals
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-600" />
                Activity Pacing & Rep Workload Demands
              </h3>
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="text-slate-600 font-medium">Total Commercial Activities Required</span>
                  <span className="font-semibold text-slate-900">
                    {req.requiredSalesActivitiesCount} sales touches
                  </span>
                </div>

                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="text-slate-600 font-medium">Direct Pitch Discovery Calls</span>
                  <span className="font-semibold text-slate-900">
                    {req.requiredCallsCount} calls
                  </span>
                </div>

                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="text-slate-600 font-medium">In-Person & Virtual Commercial Meetings</span>
                  <span className="font-semibold text-slate-900">
                    {req.requiredMeetingsCount} meetings
                  </span>
                </div>

                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="text-slate-600 font-medium">Broadcast Campaign Proposals Submitted</span>
                  <span className="font-semibold text-slate-900">
                    {req.requiredProposalsCount} proposals
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. MULTI-TIER TARGET ALLOCATIONS TAB */}
      {/* ========================================================================= */}
      {activeSubTab === 'allocations' && alloc && (
        <div className="space-y-6">
          {/* Tier Selector & Method Selector */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs">
              <button
                onClick={() => setAllocationTier('territory')}
                className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                  allocationTier === 'territory' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Territory Allocations ({alloc.territories.length})
              </button>
              <button
                onClick={() => setAllocationTier('product')}
                className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                  allocationTier === 'product' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Product-Line Allocations ({alloc.products.length})
              </button>
              <button
                onClick={() => setAllocationTier('salesperson')}
                className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                  allocationTier === 'salesperson' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Salesperson Quotas ({alloc.salespeople.length})
              </button>
              <button
                onClick={() => setAllocationTier('strategicAccounts')}
                className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                  allocationTier === 'strategicAccounts' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Key Accounts ({alloc.strategicAccounts.length})
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 font-medium">Allocation Algorithm:</span>
              <select
                value={allocationMethod}
                onChange={(e) => {
                  const newMethod = e.target.value as TargetAllocationMethod;
                  setAllocationMethod(newMethod);
                  loadData(targetQuotaInputUGX, newMethod);
                }}
                className="bg-white border border-slate-300 rounded px-2.5 py-1.5 font-medium text-slate-800 text-xs focus:outline-emerald-500"
              >
                <option value="HISTORICAL_REVENUE_WEIGHTED">Historical Revenue Weighted</option>
                <option value="STRATEGIC_GROWTH_WEIGHTED">Strategic Growth Opportunity Weighted</option>
                <option value="PIPELINE_WEIGHTED">Pipeline Weighted</option>
                <option value="EQUAL">Equal Distribution</option>
              </select>
            </div>
          </div>

          {/* Territory Table */}
          {allocationTier === 'territory' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  Western Uganda Core District Allocations
                </h3>
                <span className="text-xs text-slate-500">
                  Total Reconciled Target: <strong>UGX {alloc.reconciliation.sumTerritoryTargetsUGX.toLocaleString()}</strong>
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">District</th>
                      <th className="px-4 py-3">Share</th>
                      <th className="px-4 py-3">Allocated Target (UGX)</th>
                      <th className="px-4 py-3">Realized Won</th>
                      <th className="px-4 py-3">Forecast</th>
                      <th className="px-4 py-3">Gap (UGX)</th>
                      <th className="px-4 py-3">Attainment</th>
                      <th className="px-4 py-3">Priority</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    {alloc.territories.map((t) => (
                      <tr key={t.district} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3 font-semibold text-slate-900 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {t.district}
                        </td>
                        <td className="px-4 py-3 text-slate-600 font-medium">{t.shareOfTotalTargetPercent.toFixed(1)}%</td>
                        <td className="px-4 py-3 font-bold text-slate-900">UGX {t.allocatedTargetUGX.toLocaleString()}</td>
                        <td className="px-4 py-3 text-slate-700">UGX {t.realizedRevenueUGX.toLocaleString()}</td>
                        <td className="px-4 py-3 text-blue-700 font-medium">UGX {t.forecastRevenueUGX.toLocaleString()}</td>
                        <td className="px-4 py-3 text-rose-700">UGX {t.gapUGX.toLocaleString()}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-semibold px-2 py-0.5 rounded text-[11px] ${
                              t.attainmentPercent >= 100
                                ? 'bg-emerald-100 text-emerald-800'
                                : t.attainmentPercent >= 70
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {t.attainmentPercent.toFixed(1)}%
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-semibold px-2 py-0.5 rounded text-[10px] ${
                              t.recommendedPriority === 'EXPEDITE'
                                ? 'bg-rose-100 text-rose-800'
                                : t.recommendedPriority === 'EXPAND'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {t.recommendedPriority}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Product Table */}
          {allocationTier === 'product' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Radio className="w-4 h-4 text-emerald-600" />
                  Product & Commercial Service Line Allocations
                </h3>
                <span className="text-xs text-slate-500">
                  Total Reconciled Target: <strong>UGX {alloc.reconciliation.sumProductTargetsUGX.toLocaleString()}</strong>
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Product / Service</th>
                      <th className="px-4 py-3">Growth Lever</th>
                      <th className="px-4 py-3">Allocated Target (UGX)</th>
                      <th className="px-4 py-3">Realized Won</th>
                      <th className="px-4 py-3">Deals Needed</th>
                      <th className="px-4 py-3">Win Rate</th>
                      <th className="px-4 py-3">Attainment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    {alloc.products.map((p) => (
                      <tr key={p.productService} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3 font-semibold text-slate-900">{p.productName}</td>
                        <td className="px-4 py-3 text-slate-600">{p.productGrowthLever}</td>
                        <td className="px-4 py-3 font-bold text-slate-900">UGX {p.allocatedTargetUGX.toLocaleString()}</td>
                        <td className="px-4 py-3 text-slate-700">UGX {p.realizedRevenueUGX.toLocaleString()}</td>
                        <td className="px-4 py-3 font-semibold text-indigo-700">{p.dealCountRequired} deals</td>
                        <td className="px-4 py-3 text-slate-600 font-medium">{p.historicalWinRatePercent}%</td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-semibold px-2 py-0.5 rounded text-[11px] ${
                              p.attainmentPercent >= 100
                                ? 'bg-emerald-100 text-emerald-800'
                                : p.attainmentPercent >= 70
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {p.attainmentPercent.toFixed(1)}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Salesperson Table */}
          {allocationTier === 'salesperson' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-600" />
                  Account Executive Quotas & Activity Demands
                </h3>
                <span className="text-xs text-slate-500">
                  Total Reconciled Target: <strong>UGX {alloc.reconciliation.sumSalespersonTargetsUGX.toLocaleString()}</strong>
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Salesperson</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Allocated Target (UGX)</th>
                      <th className="px-4 py-3">Realized Won</th>
                      <th className="px-4 py-3">Pipeline</th>
                      <th className="px-4 py-3">Calls/Wk</th>
                      <th className="px-4 py-3">Meetings/Wk</th>
                      <th className="px-4 py-3">Pacing</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    {alloc.salespeople.map((s) => (
                      <tr key={s.userId} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3 font-semibold text-slate-900">{s.repName}</td>
                        <td className="px-4 py-3 text-slate-600 text-[11px]">{s.role}</td>
                        <td className="px-4 py-3 font-bold text-slate-900">UGX {s.allocatedTargetUGX.toLocaleString()}</td>
                        <td className="px-4 py-3 text-slate-700">UGX {s.realizedRevenueUGX.toLocaleString()}</td>
                        <td className="px-4 py-3 text-indigo-700 font-medium">UGX {s.pipelineUGX.toLocaleString()}</td>
                        <td className="px-4 py-3 font-semibold text-slate-800">{s.requiredWeeklyCalls}</td>
                        <td className="px-4 py-3 font-semibold text-slate-800">{s.requiredWeeklyMeetings}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-semibold px-2 py-0.5 rounded text-[11px] ${
                              s.pacingStatus === 'AHEAD'
                                ? 'bg-emerald-100 text-emerald-800'
                                : s.pacingStatus === 'ON_TRACK'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {s.pacingStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Strategic Accounts Table */}
          {allocationTier === 'strategicAccounts' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-emerald-600" />
                  Key Strategic Account Targets & Expansion Initiatives
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Account Name</th>
                      <th className="px-4 py-3">District</th>
                      <th className="px-4 py-3">Tier</th>
                      <th className="px-4 py-3">Current Realized</th>
                      <th className="px-4 py-3">Expansion Potential</th>
                      <th className="px-4 py-3">Target Quota (UGX)</th>
                      <th className="px-4 py-3">Assigned Owner</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    {alloc.strategicAccounts.map((a) => (
                      <tr key={a.customerId} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3 font-semibold text-slate-900">{a.companyName}</td>
                        <td className="px-4 py-3 text-slate-600">{a.district}</td>
                        <td className="px-4 py-3 text-[11px] font-semibold text-indigo-700">{a.strategicTier.replace(/_/g, ' ')}</td>
                        <td className="px-4 py-3 text-slate-700">UGX {a.currentRealizedUGX.toLocaleString()}</td>
                        <td className="px-4 py-3 text-emerald-700 font-medium">UGX {a.expansionPotentialUGX.toLocaleString()}</td>
                        <td className="px-4 py-3 font-bold text-slate-900">UGX {a.allocatedTargetUGX.toLocaleString()}</td>
                        <td className="px-4 py-3 text-slate-700">{a.assignedRepName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. SALES CAPACITY & HEADCOUNT TAB */}
      {/* ========================================================================= */}
      {activeSubTab === 'capacity' && cap && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase">Total Sales Capacity</span>
              <div className="text-xl font-bold text-slate-900">UGX {cap.totalSalesCapacityUGX.toLocaleString()}</div>
              <p className="text-xs text-slate-500">Across {cap.activeRepCount} active commercial representatives</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase">Capacity Headroom / Deficit</span>
              <div className={`text-xl font-bold ${cap.capacitySurplusOrDeficitUGX >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                {cap.capacitySurplusOrDeficitUGX >= 0 ? '+' : ''}UGX {cap.capacitySurplusOrDeficitUGX.toLocaleString()}
              </div>
              <p className="text-xs text-slate-500">Against UGX {cap.targetRevenueUGX.toLocaleString()} target</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase">Aggregate Capacity Load</span>
              <div className="text-xl font-bold text-slate-900">{cap.aggregateCapacityUtilizationPercent.toFixed(1)}%</div>
              <p className="text-xs text-slate-500">Recommended reps: {cap.recommendedRepsNeeded} AE(s)</p>
            </div>
          </div>

          {/* Rep Load Cards */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-600" />
              Representative Workload & Deal Throughput Limits
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {cap.repDetails.map((r) => (
                <div key={r.repId} className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-semibold text-slate-900 text-sm">{r.repName}</h4>
                      <p className="text-[11px] text-slate-500">{r.role}</p>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        r.capacityStatus === 'OPTIMAL'
                          ? 'bg-emerald-100 text-emerald-800'
                          : r.capacityStatus === 'AVAILABLE'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {r.capacityStatus}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Active Deals:</span>
                      <strong className="text-slate-900">{r.activeDealsCount} / {r.maxDealsHandled} max</strong>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Monthly Revenue Cap:</span>
                      <strong className="text-slate-900">UGX {r.revenueCapacityUGX.toLocaleString()}</strong>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Quota Coverage:</span>
                      <strong className="text-indigo-700">{r.quotaCoverageRatio}x</strong>
                    </div>
                  </div>

                  <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`h-1.5 rounded-full ${r.utilizationPercentage > 85 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                      style={{ width: `${Math.min(100, r.utilizationPercentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. COMMERCIAL BUDGET ALLOCATION & ROAS TAB */}
      {/* ========================================================================= */}
      {activeSubTab === 'budget' && bgt && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase">Commercial Operating Budget</span>
              <div className="text-xl font-bold text-slate-900">UGX {bgt.totalCommercialBudgetUGX.toLocaleString()}</div>
              <p className="text-xs text-slate-500">Cost-of-Sale: <strong className="text-emerald-700">{bgt.overallCostOfSalePercent.toFixed(1)}%</strong></p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase">Projected Commercial ROAS</span>
              <div className="text-xl font-bold text-emerald-700">{bgt.overallProjectedROAS}x</div>
              <p className="text-xs text-slate-500">Revenue Multiplier Index</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase">Budget Efficiency Rating</span>
              <div className="text-xl font-bold text-slate-900">{bgt.budgetEfficiencyRating}</div>
              <p className="text-xs text-slate-500">Operating Margin Safeguard</p>
            </div>
          </div>

          {/* Budget Categories Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                Strategic Commercial Budget Line Items
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Category Name</th>
                    <th className="px-4 py-3">Commercial Objective</th>
                    <th className="px-4 py-3">Allocated (UGX)</th>
                    <th className="px-4 py-3">Share</th>
                    <th className="px-4 py-3">ROAS</th>
                    <th className="px-4 py-3">Projected Revenue Impact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {bgt.categories.map((c) => (
                    <tr key={c.categoryId} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-4 py-3 font-semibold text-slate-900">{c.categoryName}</td>
                      <td className="px-4 py-3 text-slate-600 text-[11px]">{c.commercialObjective}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">UGX {c.allocatedBudgetUGX.toLocaleString()}</td>
                      <td className="px-4 py-3 font-medium text-slate-700">{c.shareOfTotalBudgetPercent.toFixed(1)}%</td>
                      <td className="px-4 py-3 font-bold text-emerald-700">{c.roas}x</td>
                      <td className="px-4 py-3 font-bold text-indigo-700">UGX {c.projectedRevenueImpactUGX.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. GROWTH SCENARIOS & SENSITIVITY MATRIX TAB */}
      {/* ========================================================================= */}
      {activeSubTab === 'scenarios' && scen && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {scen.list.map((s) => (
              <div key={s.scenarioId} className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        s.scenarioType === 'AGGRESSIVE_STRETCH'
                          ? 'bg-purple-100 text-purple-800'
                          : s.scenarioType === 'ACCELERATED_GROWTH'
                          ? 'bg-blue-100 text-blue-800'
                          : s.scenarioType === 'BASE_PLAN'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      {s.scenarioType.replace(/_/g, ' ')}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">{s.financialOutcome.probabilityOfAchievementPercent}% Prob.</span>
                  </div>

                  <h4 className="font-bold text-slate-900 text-sm">{s.scenarioName}</h4>
                  <p className="text-xs text-slate-500">{s.description}</p>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Expected Revenue:</span>
                    <strong className="text-slate-900">UGX {s.projectedRevenueUGX.toLocaleString()}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Attainment:</span>
                    <strong className="text-emerald-700">{s.targetAttainmentPercent.toFixed(1)}%</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Sensitivity Analysis Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Sliders className="w-4 h-4 text-emerald-600" />
                Commercial Sensitivity Matrix & Stress Test
              </h3>
              <span className="text-xs text-slate-500">
                Most Sensitive Lever: <strong className="text-slate-900">{scen.sensitivity.mostSensitiveLever}</strong>
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Variable Tested</th>
                    <th className="px-4 py-3">Shock / Shift</th>
                    <th className="px-4 py-3">Resulting Revenue (UGX)</th>
                    <th className="px-4 py-3">Revenue Delta</th>
                    <th className="px-4 py-3">Attainment Shift</th>
                    <th className="px-4 py-3">Sensitivity Rank</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {scen.sensitivity.sensitivityMatrix.map((m, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-4 py-3 font-semibold text-slate-900">{m.label}</td>
                      <td className="px-4 py-3 font-medium text-slate-700">{m.changePercent > 0 ? `+${m.changePercent}%` : `${m.changePercent}%`}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">UGX {m.resultingRevenueUGX.toLocaleString()}</td>
                      <td className={`px-4 py-3 font-bold ${m.deltaRevenueUGX >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {m.deltaRevenueUGX >= 0 ? '+' : ''}UGX {m.deltaRevenueUGX.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800">{m.deltaAttainmentPercent > 0 ? `+${m.deltaAttainmentPercent}%` : `${m.deltaAttainmentPercent}%`}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`font-semibold px-2 py-0.5 rounded text-[10px] ${
                            m.sensitivityRank === 'HIGH' ? 'bg-rose-100 text-rose-800' : m.sensitivityRank === 'MEDIUM' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {m.sensitivityRank}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. AI COMMERCIAL PLANNING ADVISOR BRIEF TAB */}
      {/* ========================================================================= */}
      {activeSubTab === 'brief' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              AI Commercial Planning & Growth Advisor Brief
            </h3>
            <button
              onClick={handleGenerateBrief}
              disabled={generatingBrief}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-all shadow-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${generatingBrief ? 'animate-spin' : ''}`} />
              Re-generate Brief
            </button>
          </div>

          {brief ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-6">
              {/* Executive Summary */}
              <div className="p-4 rounded-lg bg-emerald-50/60 border border-emerald-100 text-xs text-slate-800 leading-relaxed">
                <h4 className="font-bold text-emerald-900 text-sm mb-1 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-emerald-700" />
                  Executive Summary & Pacing Assessment
                </h4>
                {brief.executiveSummary}
              </div>

              {/* Feasibility Assessment */}
              <div className="space-y-2 text-xs">
                <h4 className="font-bold text-slate-900 uppercase tracking-wider">Feasibility Assessment</h4>
                <p className="text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
                  {brief.planFeasibilityAssessment}
                </p>
              </div>

              {/* Top Strategic Priorities */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Top Strategic Growth Priorities</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {brief.topStrategicPriorities.map((p, idx) => (
                    <div key={idx} className="p-4 rounded-lg border border-slate-200 bg-white shadow-xs space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-emerald-700">UGX {p.impactUGX.toLocaleString()}</span>
                        <span className="text-[10px] text-slate-500 font-medium">{p.owner}</span>
                      </div>
                      <h5 className="font-semibold text-slate-900">{p.priority}</h5>
                      <p className="text-slate-600">{p.action}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recommended Executive Decisions */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Recommended Management Interventions</h4>
                <div className="space-y-2">
                  {brief.recommendedExecutiveDecisions.map((d, idx) => (
                    <div key={idx} className="p-3 rounded-lg border border-slate-200 bg-slate-50/50 flex flex-col md:flex-row md:items-center md:justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              d.urgency === 'IMMEDIATE' ? 'bg-rose-100 text-rose-800' : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {d.urgency}
                          </span>
                          <strong className="text-slate-900 font-semibold">{d.decision}</strong>
                        </div>
                        <p className="text-slate-600 text-[11px]">Risk if ignored: {d.riskIfIgnored}</p>
                      </div>
                      {d.financialImpactUGX && (
                        <span className="font-bold text-emerald-700 whitespace-nowrap">
                          UGX {d.financialImpactUGX.toLocaleString()}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Grounded Claims */}
              <div className="space-y-2 pt-4 border-t border-slate-100 text-xs">
                <h4 className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">Grounded Epistemic Claims</h4>
                <div className="space-y-1">
                  {brief.claims.map((c, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-slate-600">
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-800">
                        {c.type}
                      </span>
                      <span>{c.statement}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-slate-500 text-xs">
              No brief generated yet. Click "Re-generate Brief" to generate grounded insights.
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7. PLAN VERSION HISTORY & SNAPSHOTS TAB */}
      {/* ========================================================================= */}
      {activeSubTab === 'snapshots' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-600" />
              Commercial Plan Version History & Variance Comparison
            </h3>
            <button
              onClick={() => setIsSnapshotModalOpen(true)}
              className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-all shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Snapshot
            </button>
          </div>

          {snap?.comparison && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Version Variance Comparison</h4>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 space-y-1">
                  <span className="text-slate-500">Target Variance:</span>
                  <div className="text-sm font-bold text-slate-900">
                    UGX {snap.comparison.targetVarianceUGX.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 space-y-1">
                  <span className="text-slate-500">Gap Variance:</span>
                  <div className={`text-sm font-bold ${snap.comparison.gapVarianceUGX <= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    UGX {snap.comparison.gapVarianceUGX.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 space-y-1">
                  <span className="text-slate-500">Capacity Variance:</span>
                  <div className="text-sm font-bold text-slate-900">
                    UGX {snap.comparison.capacityVarianceUGX.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 space-y-1">
                  <span className="text-slate-500">Trend Classification:</span>
                  <div className="text-sm font-bold text-emerald-700">
                    {snap.comparison.trend.replace(/_/g, ' ')}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Snapshot Modal */}
      {isSnapshotModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-5 shadow-xl border border-slate-200 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Save Commercial Plan Snapshot</h3>
            <p className="text-xs text-slate-600">
              Record current target allocations, capacity parameters, and budget configuration as an immutable version.
            </p>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700">Revision Notes / Management Memo</label>
              <textarea
                value={snapshotNotes}
                onChange={(e) => setSnapshotNotes(e.target.value)}
                placeholder="e.g., Q3 mid-quarter quota adjustment with Sheema OB activation focus..."
                className="w-full text-xs border border-slate-300 rounded-lg p-2.5 h-24 focus:outline-emerald-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setIsSnapshotModalOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 rounded font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateSnapshot}
                disabled={creatingSnapshot}
                className="px-4 py-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white rounded font-medium transition-all"
              >
                {creatingSnapshot ? 'Saving...' : 'Confirm & Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
