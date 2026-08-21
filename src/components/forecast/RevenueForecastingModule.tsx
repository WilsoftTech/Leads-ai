import React, { useState, useEffect, useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Target,
  ShieldAlert,
  Calendar,
  Sparkles,
  Sliders,
  Layers,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ArrowRight,
  FileText,
  Camera,
  BarChart3,
  PieChart,
  Users,
  MapPin,
  Radio,
  HelpCircle,
  RefreshCw,
  Info,
  ChevronDown,
  ChevronUp,
  Filter,
  Check,
  X,
  Zap,
} from 'lucide-react';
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
  ForecastCategory,
  AuthUser,
} from '../../types';
import {
  fetchForecastSummary,
  fetchPipelineContributions,
  fetchForecastRisks,
  fetchQuotaBreakdown,
  runForecastSimulation,
  fetchForecastSnapshots,
  createForecastSnapshotApi,
  fetchForecastAccuracy,
  generateAIExecutiveBriefApi,
} from '../../services/forecastApi';
import { formatUGX } from '../../utils/salesIntelligenceEngine';

interface RevenueForecastingModuleProps {
  currentUser: AuthUser;
}

export function RevenueForecastingModule({ currentUser }: RevenueForecastingModuleProps) {
  // Period & Filter State
  const [selectedPeriod, setSelectedPeriod] = useState<ForecastPeriodType>('THIS_MONTH');
  const [activeSubTab, setActiveSubTab] = useState<
    'brief' | 'waterfall' | 'deals' | 'quota' | 'simulator' | 'accuracy'
  >('brief');

  // Core Data States
  const [summary, setSummary] = useState<DeterministicForecastSummary | null>(null);
  const [contributions, setContributions] = useState<OpportunityForecastContribution[]>([]);
  const [risks, setRisks] = useState<ForecastRiskItem[]>([]);
  const [repBreakdown, setRepBreakdown] = useState<RepForecastBreakdown[]>([]);
  const [territoryBreakdown, setTerritoryBreakdown] = useState<TerritoryForecastBreakdown[]>([]);
  const [productBreakdown, setProductBreakdown] = useState<ProductForecastBreakdown[]>([]);
  const [snapshots, setSnapshots] = useState<ForecastSnapshot[]>([]);
  const [accuracy, setAccuracy] = useState<ForecastAccuracyMetrics | null>(null);
  const [aiBrief, setAiBrief] = useState<AIExecutiveForecastBrief | null>(null);

  // UI & Loading States
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isAiBriefLoading, setIsAiBriefLoading] = useState<boolean>(false);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [isCapturingSnapshot, setIsCapturingSnapshot] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Deals Filter State
  const [dealCategoryFilter, setDealCategoryFilter] = useState<string>('ALL');
  const [dealSearchQuery, setDealSearchQuery] = useState<string>('');
  const [selectedDealForDetail, setSelectedDealForDetail] = useState<OpportunityForecastContribution | null>(null);

  // Simulator State (Ephemeral)
  const [simScenario, setSimScenario] = useState<'BASE_CASE' | 'UPSIDE' | 'DOWNSIDE' | 'STRESS_TEST'>('BASE_CASE');
  const [simProbModifier, setSimProbModifier] = useState<number>(0);
  const [simDelayedDeals, setSimDelayedDeals] = useState<string[]>([]);
  const [simExcludedDeals, setSimExcludedDeals] = useState<string[]>([]);
  const [simForceWonDeals, setSimForceWonDeals] = useState<string[]>([]);
  const [simulationResult, setSimulationResult] = useState<ForecastSimulationResult | null>(null);

  // 1. Initial & Period Data Fetching
  const loadForecastData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [sumData, contribData, riskData, quotaData, snapData, accData] = await Promise.all([
        fetchForecastSummary(selectedPeriod),
        fetchPipelineContributions(selectedPeriod),
        fetchForecastRisks(selectedPeriod),
        fetchQuotaBreakdown(selectedPeriod),
        fetchForecastSnapshots(),
        fetchForecastAccuracy(),
      ]);

      setSummary(sumData);
      setContributions(contribData.contributions);
      setRisks(riskData.risks);
      setRepBreakdown(quotaData.representatives);
      setTerritoryBreakdown(quotaData.territories);
      setProductBreakdown(quotaData.products);
      setSnapshots(snapData);
      setAccuracy(accData);
    } catch (err: any) {
      console.error('[Forecast Load Error]', err);
      setError(err.message || 'Failed to load revenue forecasting data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadForecastData();
  }, [selectedPeriod]);

  // 2. AI Executive Brief Generation
  const loadAiBrief = async () => {
    setIsAiBriefLoading(true);
    try {
      const brief = await generateAIExecutiveBriefApi(selectedPeriod);
      setAiBrief(brief);
    } catch (err: any) {
      console.warn('[AI Brief Error]', err);
    } finally {
      setIsAiBriefLoading(false);
    }
  };

  useEffect(() => {
    if (activeSubTab === 'brief' && !aiBrief && !isLoading) {
      loadAiBrief();
    }
  }, [activeSubTab, selectedPeriod, isLoading]);

  // 3. Simulator Execution
  const triggerSimulation = async (scenario: 'BASE_CASE' | 'UPSIDE' | 'DOWNSIDE' | 'STRESS_TEST') => {
    setIsSimulating(true);
    try {
      const input: ForecastSimulationInput = {
        scenarioType: scenario,
        probabilityModifierPercent: simProbModifier,
        simulatedDelayDealIds: simDelayedDeals,
        excludeDealIds: simExcludedDeals,
        forceWonDealIds: simForceWonDeals,
      };
      const result = await runForecastSimulation(input);
      setSimulationResult(result);
    } catch (err: any) {
      console.error('[Simulation Error]', err);
    } finally {
      setIsSimulating(false);
    }
  };

  // 4. Snapshot Creation
  const handleCaptureSnapshot = async () => {
    setIsCapturingSnapshot(true);
    try {
      const snap = await createForecastSnapshotApi(
        selectedPeriod,
        `Snapshot taken by ${currentUser.name} (${currentUser.role})`
      );
      setSnapshots((prev) => [snap, ...prev]);
    } catch (err: any) {
      console.error('[Snapshot Capture Error]', err);
    } finally {
      setIsCapturingSnapshot(false);
    }
  };

  // Filtered Deals
  const filteredContributions = useMemo(() => {
    return contributions.filter((c) => {
      if (dealCategoryFilter !== 'ALL' && c.forecastCategory !== dealCategoryFilter) {
        return false;
      }
      if (dealSearchQuery.trim()) {
        const q = dealSearchQuery.toLowerCase();
        return (
          c.title.toLowerCase().includes(q) ||
          c.companyName.toLowerCase().includes(q) ||
          c.assignedSalesperson.toLowerCase().includes(q) ||
          c.district.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [contributions, dealCategoryFilter, dealSearchQuery]);

  return (
    <div className="flex-1 bg-slate-900 text-slate-100 min-h-screen p-6 overflow-y-auto">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
              <BarChart3 className="w-7 h-7 text-indigo-400" />
              Revenue Forecasting & Executive Decision Intelligence
            </h1>
            <span className="bg-indigo-950 text-indigo-300 text-xs px-2.5 py-0.5 rounded-full border border-indigo-800 font-medium">
              Phase 10 Production
            </span>
          </div>
          <p className="text-slate-400 text-sm mt-1">
            Deterministic probability-weighted revenue projection, quota gap analysis, and advisory executive intelligence.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Period Selector */}
          <div className="bg-slate-800 p-1 rounded-lg border border-slate-700 flex items-center">
            {(['THIS_MONTH', 'NEXT_MONTH', 'THIS_QUARTER', 'YEAR_TO_DATE'] as ForecastPeriodType[]).map((period) => (
              <button
                key={period}
                id={`forecast-period-${period.toLowerCase()}`}
                onClick={() => {
                  setSelectedPeriod(period);
                  setAiBrief(null);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  selectedPeriod === period
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'
                }`}
              >
                {period.replace(/_/g, ' ')}
              </button>
            ))}
          </div>

          <button
            id="refresh-forecast-btn"
            onClick={loadForecastData}
            disabled={isLoading}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg border border-slate-700 transition"
            title="Refresh Forecast Data"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          {(currentUser.role === 'SALES_MANAGER' || currentUser.role === 'ADMIN') && (
            <button
              id="capture-snapshot-btn"
              onClick={handleCaptureSnapshot}
              disabled={isCapturingSnapshot}
              className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg shadow-sm transition"
            >
              <Camera className="w-3.5 h-3.5" />
              {isCapturingSnapshot ? 'Capturing...' : 'Capture Snapshot'}
            </button>
          )}
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="mt-4 p-4 bg-rose-950/50 border border-rose-800 rounded-lg text-rose-300 text-sm flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* High-Level Financial KPI Bar */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 mt-6">
          {/* Target Quota */}
          <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700/60 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
              <span>Target Quota</span>
              <Target className="w-4 h-4 text-slate-400" />
            </div>
            <div className="text-xl font-bold text-white mt-1.5">
              {formatUGX(summary.stationQuotaUGX)}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              {summary.periodLabel}
            </div>
          </div>

          {/* Closed-Won Revenue */}
          <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700/60 shadow-sm">
            <div className="flex items-center justify-between text-emerald-400 text-xs font-medium">
              <span>Closed-Won (100%)</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-xl font-bold text-emerald-300 mt-1.5">
              {formatUGX(summary.closedWonRevenueUGX)}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              {summary.closedWonDealsCount} contracts confirmed
            </div>
          </div>

          {/* Weighted Pipeline */}
          <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700/60 shadow-sm">
            <div className="flex items-center justify-between text-indigo-400 text-xs font-medium">
              <span>Weighted Pipeline</span>
              <Activity className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-xl font-bold text-indigo-300 mt-1.5">
              {formatUGX(summary.weightedPipelineUGX)}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              From {formatUGX(summary.rawOpenPipelineUGX)} raw ({summary.totalOpenDeals} deals)
            </div>
          </div>

          {/* Projected Revenue */}
          <div className="bg-slate-800/80 p-4 rounded-xl border border-indigo-900/50 shadow-sm bg-gradient-to-br from-slate-800 to-indigo-950/30">
            <div className="flex items-center justify-between text-indigo-300 text-xs font-semibold">
              <span>Projected Net Revenue</span>
              <TrendingUp className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-xl font-bold text-white mt-1.5">
              {formatUGX(summary.projectedRevenueUGX)}
            </div>
            <div className="text-xs text-indigo-300/80 mt-1 flex items-center gap-1 font-medium">
              <span>{summary.projectedAttainmentPercentage}% Attainment</span>
            </div>
          </div>

          {/* Forecast Gap */}
          <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700/60 shadow-sm">
            <div className="flex items-center justify-between text-amber-400 text-xs font-medium">
              <span>Quota Shortfall Gap</span>
              <ShieldAlert className="w-4 h-4 text-amber-400" />
            </div>
            <div className={`text-xl font-bold mt-1.5 ${summary.forecastGapUGX > 0 ? 'text-amber-300' : 'text-emerald-400'}`}>
              {summary.forecastGapUGX > 0 ? formatUGX(summary.forecastGapUGX) : 'Quota Met ✓'}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              {summary.forecastGapUGX > 0 ? 'Required closing target' : 'Pacing ahead of target'}
            </div>
          </div>

          {/* Pipeline Coverage */}
          <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700/60 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
              <span>Pipeline Coverage</span>
              <Layers className="w-4 h-4 text-slate-400" />
            </div>
            <div className={`text-xl font-bold mt-1.5 ${summary.pipelineCoverageRatio >= 2.5 ? 'text-emerald-400' : 'text-amber-400'}`}>
              {summary.pipelineCoverageRatio}x
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Benchmark target: 3.0x
            </div>
          </div>
        </div>
      )}

      {/* Sub-Navigation Tabs */}
      <div className="flex items-center gap-2 mt-6 border-b border-slate-800 pb-2">
        <button
          id="subtab-brief"
          onClick={() => setActiveSubTab('brief')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeSubTab === 'brief'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <Sparkles className="w-4 h-4 text-amber-300" />
          AI Executive Brief
        </button>

        <button
          id="subtab-waterfall"
          onClick={() => setActiveSubTab('waterfall')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeSubTab === 'waterfall'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          Revenue Waterfall & Mix
        </button>

        <button
          id="subtab-deals"
          onClick={() => setActiveSubTab('deals')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeSubTab === 'deals'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <FileText className="w-4 h-4" />
          Deal-Level Pipeline ({contributions.length})
        </button>

        <button
          id="subtab-quota"
          onClick={() => setActiveSubTab('quota')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeSubTab === 'quota'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <Users className="w-4 h-4" />
          Quota Breakdown
        </button>

        <button
          id="subtab-simulator"
          onClick={() => {
            setActiveSubTab('simulator');
            if (!simulationResult) triggerSimulation('BASE_CASE');
          }}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeSubTab === 'simulator'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <Sliders className="w-4 h-4" />
          Scenario Simulator
        </button>

        <button
          id="subtab-accuracy"
          onClick={() => setActiveSubTab('accuracy')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
            activeSubTab === 'accuracy'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
        >
          <Camera className="w-4 h-4" />
          Historical Snapshots & Accuracy
        </button>
      </div>

      {/* Main Tab Content */}
      <div className="mt-6">
        {/* ========================================================================= */}
        {/* 1. AI EXECUTIVE BRIEF TAB */}
        {/* ========================================================================= */}
        {activeSubTab === 'brief' && (
          <div className="space-y-6">
            {isAiBriefLoading ? (
              <div className="bg-slate-800/60 p-12 rounded-xl border border-slate-700/60 flex flex-col items-center justify-center text-center">
                <Sparkles className="w-8 h-8 text-indigo-400 animate-pulse" />
                <h3 className="text-lg font-semibold text-white mt-3">Synthesizing Executive Decision Intelligence</h3>
                <p className="text-slate-400 text-sm max-w-md mt-1">
                  Correlating stage dwell times, representative pacing, and regional macroeconomic signals...
                </p>
              </div>
            ) : aiBrief ? (
              <div className="space-y-6">
                {/* Advisory Header Banner */}
                <div className="bg-gradient-to-r from-indigo-950/80 via-slate-800 to-slate-800 p-6 rounded-xl border border-indigo-800/60 shadow-md">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="px-2.5 py-1 bg-indigo-500/20 text-indigo-300 text-xs font-semibold rounded-md border border-indigo-500/30 uppercase tracking-wider">
                        Executive Intelligence Brief
                      </span>
                      <span className="text-xs text-slate-400">
                        {aiBrief.isAdvisory ? 'Advisory AI Layer • Zero CRM Mutation' : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400">Confidence Score:</span>
                      <span className="text-xs font-bold text-emerald-400 bg-emerald-950/50 px-2 py-0.5 rounded border border-emerald-800">
                        {aiBrief.confidence}% Grounded
                      </span>
                    </div>
                  </div>

                  <h2 className="text-xl font-bold text-white mt-3">
                    {aiBrief.forecastHeadline}
                  </h2>

                  <p className="text-slate-300 text-sm mt-2 leading-relaxed bg-slate-900/60 p-3.5 rounded-lg border border-slate-800">
                    {aiBrief.executiveSummary}
                  </p>
                </div>

                {/* Two-Column: Major Drivers & Major Risks */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Drivers */}
                  <div className="bg-slate-800/80 p-5 rounded-xl border border-slate-700/60">
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-emerald-400" />
                      Primary Revenue Drivers
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">Top deals anchoring current forecast trajectory.</p>

                    <div className="mt-4 space-y-3">
                      {aiBrief.majorRevenueDrivers.map((driver, idx) => (
                        <div key={idx} className="p-3 bg-slate-900/60 rounded-lg border border-slate-800">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-200 text-sm">{driver.title}</span>
                            <span className="text-xs font-bold text-emerald-400">{formatUGX(driver.contributionUGX)}</span>
                          </div>
                          <p className="text-xs text-slate-300 mt-1">{driver.reason}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Risks */}
                  <div className="bg-slate-800/80 p-5 rounded-xl border border-slate-700/60">
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <ShieldAlert className="w-5 h-5 text-rose-400" />
                      Key Commercial Risks
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">High-exposure pipeline vulnerabilities requiring intervention.</p>

                    <div className="mt-4 space-y-3">
                      {aiBrief.majorRevenueRisks.map((risk, idx) => (
                        <div key={idx} className="p-3 bg-slate-900/60 rounded-lg border border-slate-800">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-rose-300 text-sm">{risk.title}</span>
                            <span className="text-xs font-bold text-amber-400">Exposure: {formatUGX(risk.exposureUGX)}</span>
                          </div>
                          <p className="text-xs text-slate-300 mt-1">{risk.impact}</p>
                          <p className="text-xs text-indigo-300 mt-1.5 font-medium">{risk.recommendedMitigation}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Recommended Interventions */}
                <div className="bg-slate-800/80 p-5 rounded-xl border border-slate-700/60">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Zap className="w-5 h-5 text-amber-400" />
                    Recommended Executive Interventions
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                    {aiBrief.recommendedInterventions.map((action, idx) => (
                      <div key={idx} className="p-4 bg-slate-900/80 rounded-lg border border-slate-800 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-amber-950/80 text-amber-300 border border-amber-800">
                              {action.priority} PRIORITY
                            </span>
                            <span className="text-xs text-slate-400 font-medium">Target: {action.target}</span>
                          </div>
                          <p className="text-sm font-medium text-slate-200 mt-2">{action.action}</p>
                        </div>
                        <div className="mt-3 pt-2 border-t border-slate-800 text-xs text-emerald-400 flex items-center justify-between">
                          <span>Projected Gap Reduction:</span>
                          <span className="font-bold">+{formatUGX(action.expectedRevenueImpactUGX)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-slate-400">
                Click refresh to generate the AI Executive Decision Brief.
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* 2. REVENUE WATERFALL & MIX TAB */}
        {/* ========================================================================= */}
        {activeSubTab === 'waterfall' && summary && (
          <div className="space-y-6">
            {/* Category Breakdown Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Committed */}
              <div className="p-4 bg-emerald-950/20 border border-emerald-800/50 rounded-xl">
                <div className="flex items-center justify-between text-xs text-emerald-300 font-bold uppercase tracking-wider">
                  <span>Committed (≥70%)</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-2xl font-bold text-white mt-2">
                  {formatUGX(summary.committedForecastUGX)}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {summary.committedDealsCount} late-stage proposals with minimal dwell risk.
                </p>
              </div>

              {/* Likely */}
              <div className="p-4 bg-indigo-950/20 border border-indigo-800/50 rounded-xl">
                <div className="flex items-center justify-between text-xs text-indigo-300 font-bold uppercase tracking-wider">
                  <span>Likely (50-69%)</span>
                  <Activity className="w-4 h-4 text-indigo-400" />
                </div>
                <div className="text-2xl font-bold text-white mt-2">
                  {formatUGX(summary.likelyForecastUGX)}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {summary.likelyDealsCount} qualified negotiations in active touchpoint cadence.
                </p>
              </div>

              {/* Upside */}
              <div className="p-4 bg-amber-950/20 border border-amber-800/50 rounded-xl">
                <div className="flex items-center justify-between text-xs text-amber-300 font-bold uppercase tracking-wider">
                  <span>Upside (&lt;50%)</span>
                  <TrendingUp className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-2xl font-bold text-white mt-2">
                  {formatUGX(summary.upsideForecastUGX)}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {summary.upsideDealsCount} early stage opportunities in discovery or meeting.
                </p>
              </div>

              {/* At Risk */}
              <div className="p-4 bg-rose-950/20 border border-rose-800/50 rounded-xl">
                <div className="flex items-center justify-between text-xs text-rose-300 font-bold uppercase tracking-wider">
                  <span>At-Risk Pipeline</span>
                  <ShieldAlert className="w-4 h-4 text-rose-400" />
                </div>
                <div className="text-2xl font-bold text-white mt-2">
                  {formatUGX(summary.atRiskPipelineUGX)}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {summary.atRiskDealsCount} deals stalled &gt;14 days or stage dwell exceeded.
                </p>
              </div>
            </div>

            {/* Waterfall Table Breakdown */}
            <div className="bg-slate-800/80 p-6 rounded-xl border border-slate-700/60">
              <h3 className="text-base font-bold text-white">Deterministic Revenue Waterfall Reconciliation</h3>
              <p className="text-xs text-slate-400 mt-1">
                Audit trail confirming closed revenue aggregation and risk-weighted open pipeline additions.
              </p>

              <div className="mt-4 divide-y divide-slate-800 border border-slate-700/60 rounded-lg overflow-hidden">
                {summary.waterfallSteps.map((step, idx) => (
                  <div key={idx} className="p-4 flex items-center justify-between bg-slate-900/60 hover:bg-slate-900 transition">
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full bg-slate-800 text-slate-300 flex items-center justify-center text-xs font-bold">
                        {idx + 1}
                      </span>
                      <div>
                        <div className="font-semibold text-slate-200 text-sm">{step.step}</div>
                        <div className="text-xs text-slate-400">{step.type}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-base font-bold text-white">{formatUGX(step.valueUGX)}</div>
                      <div className="text-xs text-slate-400">Cumulative: {formatUGX(step.cumulativeUGX)}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Explainability Footer */}
              <div className="mt-4 p-3.5 bg-indigo-950/30 rounded-lg border border-indigo-900/40 text-xs text-indigo-300 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-indigo-400" />
                  Calculation Integrity & Verification:
                </div>
                <p>• {summary.explainability.baseMethodology}</p>
                <p>• {summary.explainability.closedWonRule}</p>
                <p>• {summary.explainability.probabilityWeightsRule}</p>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* 3. DEAL-LEVEL PIPELINE TAB */}
        {/* ========================================================================= */}
        {activeSubTab === 'deals' && (
          <div className="space-y-4">
            {/* Filters */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-3 bg-slate-800/80 p-4 rounded-xl border border-slate-700/60">
              <div className="flex items-center gap-2 w-full md:w-auto">
                <span className="text-xs font-medium text-slate-400">Filter Category:</span>
                <select
                  id="deal-category-filter-select"
                  value={dealCategoryFilter}
                  onChange={(e) => setDealCategoryFilter(e.target.value)}
                  className="bg-slate-900 border border-slate-700 text-xs text-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:border-indigo-500"
                >
                  <option value="ALL">All Categories</option>
                  <option value="COMMITTED">Committed Only</option>
                  <option value="LIKELY">Likely Only</option>
                  <option value="UPSIDE">Upside Only</option>
                  <option value="AT_RISK">At Risk Only</option>
                  <option value="EXCLUDED">Excluded (Won/Lost)</option>
                </select>
              </div>

              <input
                type="text"
                id="deal-search-input"
                value={dealSearchQuery}
                onChange={(e) => setDealSearchQuery(e.target.value)}
                placeholder="Search deals by title, company, salesperson or district..."
                className="w-full md:w-80 bg-slate-900 border border-slate-700 text-xs text-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {/* Table */}
            <div className="bg-slate-800/80 rounded-xl border border-slate-700/60 overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-900/80 text-slate-400 font-semibold border-b border-slate-700">
                    <tr>
                      <th className="p-3.5">Opportunity</th>
                      <th className="p-3.5">Stage & Dwell</th>
                      <th className="p-3.5">Assigned Rep / Territory</th>
                      <th className="p-3.5 text-right">Face Amount</th>
                      <th className="p-3.5 text-center">Effective Prob</th>
                      <th className="p-3.5 text-right">Weighted UGX</th>
                      <th className="p-3.5 text-center">Category</th>
                      <th className="p-3.5 text-center">Risks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {filteredContributions.map((deal) => (
                      <tr
                        key={deal.opportunityId}
                        id={`deal-row-${deal.opportunityId}`}
                        onClick={() => setSelectedDealForDetail(deal)}
                        className="hover:bg-slate-750/50 cursor-pointer transition"
                      >
                        <td className="p-3.5">
                          <div className="font-semibold text-white">{deal.title}</div>
                          <div className="text-slate-400 text-[11px]">{deal.companyName}</div>
                        </td>
                        <td className="p-3.5">
                          <span className="font-medium text-slate-200">{deal.stage}</span>
                          <div className="text-slate-400 text-[11px]">{deal.daysInStage}d in stage ({deal.opportunityAgeDays}d total)</div>
                        </td>
                        <td className="p-3.5">
                          <div className="text-slate-200">{deal.assignedSalesperson}</div>
                          <div className="text-slate-400 text-[11px]">{deal.district}</div>
                        </td>
                        <td className="p-3.5 text-right font-bold text-slate-100">
                          {formatUGX(deal.amountUGX)}
                        </td>
                        <td className="p-3.5 text-center">
                          <span className="px-2 py-0.5 rounded font-bold bg-slate-900 text-indigo-300 border border-slate-700">
                            {deal.effectiveProbability}%
                          </span>
                        </td>
                        <td className="p-3.5 text-right font-bold text-emerald-400">
                          {formatUGX(deal.weightedValueUGX)}
                        </td>
                        <td className="p-3.5 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              deal.forecastCategory === 'COMMITTED'
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                : deal.forecastCategory === 'LIKELY'
                                ? 'bg-indigo-950 text-indigo-300 border border-indigo-800'
                                : deal.forecastCategory === 'AT_RISK'
                                ? 'bg-rose-950 text-rose-300 border border-rose-800'
                                : deal.forecastCategory === 'UPSIDE'
                                ? 'bg-amber-950 text-amber-300 border border-amber-800'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {deal.forecastCategory}
                          </span>
                        </td>
                        <td className="p-3.5 text-center">
                          {deal.riskCount > 0 ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-950 text-rose-300 border border-rose-800">
                              {deal.riskCount} flags
                            </span>
                          ) : (
                            <span className="text-emerald-400 font-bold">✓</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Deal Explanation Detail Modal */}
            {selectedDealForDetail && (
              <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-lg text-white">{selectedDealForDetail.title}</h3>
                    <button
                      onClick={() => setSelectedDealForDetail(null)}
                      className="p-1 text-slate-400 hover:text-white"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="p-3 bg-slate-800/80 rounded-lg text-xs space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Company:</span>
                      <span className="font-semibold text-white">{selectedDealForDetail.companyName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Total Value:</span>
                      <span className="font-bold text-emerald-400">{formatUGX(selectedDealForDetail.amountUGX)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Base Probability:</span>
                      <span className="text-white">{selectedDealForDetail.baseProbability}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Effective Weighted Probability:</span>
                      <span className="font-bold text-indigo-400">{selectedDealForDetail.effectiveProbability}%</span>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                      Deterministic Adjustment Explanation:
                    </h4>
                    <p className="text-xs text-slate-300 mt-1.5 p-3 bg-slate-950 rounded border border-slate-800 leading-relaxed">
                      {selectedDealForDetail.calculationExplanation}
                    </p>
                  </div>

                  {selectedDealForDetail.risks.length > 0 && (
                    <div>
                      <h4 className="text-xs font-bold text-rose-400 uppercase tracking-wider">
                        Active Risk Flags ({selectedDealForDetail.risks.length}):
                      </h4>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {selectedDealForDetail.risks.map((r, i) => (
                          <span key={i} className="px-2 py-0.5 bg-rose-950 text-rose-300 text-[10px] font-semibold rounded border border-rose-800">
                            {r}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-800 flex justify-end">
                    <button
                      onClick={() => setSelectedDealForDetail(null)}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg"
                    >
                      Close Details
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* 4. QUOTA BREAKDOWN TAB */}
        {/* ========================================================================= */}
        {activeSubTab === 'quota' && (
          <div className="space-y-6">
            {/* Sales Representatives Table */}
            <div className="bg-slate-800/80 p-5 rounded-xl border border-slate-700/60">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-400" />
                Sales Representative Quota Attainment
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Individual salesperson pacing and required pipeline coverage.</p>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-900/80 text-slate-400 font-semibold border-b border-slate-700">
                    <tr>
                      <th className="p-3">Representative</th>
                      <th className="p-3 text-right">Quota</th>
                      <th className="p-3 text-right">Closed Won</th>
                      <th className="p-3 text-right">Weighted Pipeline</th>
                      <th className="p-3 text-right">Projected Revenue</th>
                      <th className="p-3 text-center">Attainment %</th>
                      <th className="p-3 text-right">Gap to Quota</th>
                      <th className="p-3 text-center">Coverage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {repBreakdown.map((rep, idx) => (
                      <tr key={idx} className="hover:bg-slate-750/50">
                        <td className="p-3 font-semibold text-white">{rep.repName}</td>
                        <td className="p-3 text-right text-slate-300">{formatUGX(rep.monthlyQuotaUGX)}</td>
                        <td className="p-3 text-right text-emerald-400 font-medium">{formatUGX(rep.closedWonRevenueUGX)}</td>
                        <td className="p-3 text-right text-indigo-400">{formatUGX(rep.weightedPipelineUGX)}</td>
                        <td className="p-3 text-right font-bold text-white">{formatUGX(rep.projectedRevenueUGX)}</td>
                        <td className="p-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded font-bold ${
                              rep.projectedAttainmentPercentage >= 80
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                : 'bg-amber-950 text-amber-300 border border-amber-800'
                            }`}
                          >
                            {rep.projectedAttainmentPercentage}%
                          </span>
                        </td>
                        <td className="p-3 text-right font-bold text-amber-300">
                          {rep.projectedQuotaGapUGX > 0 ? formatUGX(rep.projectedQuotaGapUGX) : 'Met ✓'}
                        </td>
                        <td className="p-3 text-center text-slate-300 font-medium">
                          {rep.pipelineCoverageRatio}x
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Territory Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Territories */}
              <div className="bg-slate-800/80 p-5 rounded-xl border border-slate-700/60">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-emerald-400" />
                  Territory & District Forecast
                </h3>
                <div className="mt-4 space-y-3">
                  {territoryBreakdown.slice(0, 5).map((terr, idx) => (
                    <div key={idx} className="p-3 bg-slate-900/60 rounded-lg border border-slate-800 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-slate-200 text-sm">{terr.territory}</div>
                        <div className="text-xs text-slate-400">{terr.dealCount} active opportunities</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-white text-sm">{formatUGX(terr.projectedRevenueUGX)}</div>
                        <div className="text-xs text-indigo-300">{terr.projectedAttainmentPercentage}% of quota</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Products */}
              <div className="bg-slate-800/80 p-5 rounded-xl border border-slate-700/60">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Radio className="w-5 h-5 text-amber-400" />
                  Commercial Product Mix Forecast
                </h3>
                <div className="mt-4 space-y-3">
                  {productBreakdown.slice(0, 5).map((prod, idx) => (
                    <div key={idx} className="p-3 bg-slate-900/60 rounded-lg border border-slate-800 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-slate-200 text-sm">{prod.productLabel}</div>
                        <div className="text-xs text-slate-400">{prod.dealCount} deals registered</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-white text-sm">{formatUGX(prod.projectedRevenueUGX)}</div>
                        <div className="text-xs text-emerald-300">{prod.projectedAttainmentPercentage}% of quota</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* 5. SCENARIO SIMULATOR TAB */}
        {/* ========================================================================= */}
        {activeSubTab === 'simulator' && (
          <div className="space-y-6">
            <div className="bg-slate-800/80 p-5 rounded-xl border border-slate-700/60">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Sliders className="w-5 h-5 text-indigo-400" />
                    Deal Slip & Macro Scenario Simulator
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Strictly ephemeral read-only calculations. Zero mutations to underlying CRM records.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {(['BASE_CASE', 'UPSIDE', 'DOWNSIDE', 'STRESS_TEST'] as const).map((scen) => (
                    <button
                      key={scen}
                      id={`sim-scen-${scen.toLowerCase()}`}
                      onClick={() => {
                        setSimScenario(scen);
                        triggerSimulation(scen);
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                        simScenario === scen
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'bg-slate-900 text-slate-300 hover:bg-slate-700 border border-slate-700'
                      }`}
                    >
                      {scen.replace(/_/g, ' ')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Simulation Results Box */}
              {simulationResult && (
                <div className="mt-6 p-5 bg-slate-900/90 rounded-xl border border-indigo-900/50 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="p-3.5 bg-slate-800 rounded-lg border border-slate-700">
                      <span className="text-xs text-slate-400">Original Forecast:</span>
                      <div className="text-xl font-bold text-white mt-1">
                        {formatUGX(simulationResult.originalForecastUGX)}
                      </div>
                      <span className="text-xs text-slate-400">{simulationResult.originalAttainmentPercentage}% attainment</span>
                    </div>

                    <div className="p-3.5 bg-slate-800 rounded-lg border border-slate-700">
                      <span className="text-xs text-slate-400">Simulated Forecast:</span>
                      <div className="text-xl font-bold text-indigo-300 mt-1">
                        {formatUGX(simulationResult.simulatedForecastUGX)}
                      </div>
                      <span className="text-xs text-slate-400">{simulationResult.simulatedAttainmentPercentage}% attainment</span>
                    </div>

                    <div className="p-3.5 bg-slate-800 rounded-lg border border-slate-700">
                      <span className="text-xs text-slate-400">Net Delta:</span>
                      <div
                        className={`text-xl font-bold mt-1 ${
                          simulationResult.deltaUGX >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {simulationResult.deltaUGX >= 0 ? '+' : ''}
                        {formatUGX(simulationResult.deltaUGX)}
                      </div>
                      <span className="text-xs text-slate-400">
                        {simulationResult.attainmentDeltaPercentage >= 0 ? '+' : ''}
                        {simulationResult.attainmentDeltaPercentage}% shift
                      </span>
                    </div>

                    <div className="p-3.5 bg-slate-800 rounded-lg border border-slate-700">
                      <span className="text-xs text-slate-400">Simulated Quota Gap:</span>
                      <div className="text-xl font-bold text-amber-300 mt-1">
                        {formatUGX(simulationResult.simulatedGapUGX)}
                      </div>
                      <span className="text-xs text-slate-400">
                        Delta: {formatUGX(simulationResult.gapDeltaUGX)}
                      </span>
                    </div>
                  </div>

                  {simulationResult.simulationNotes.length > 0 && (
                    <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-xs text-slate-300 space-y-1">
                      <span className="font-semibold text-indigo-400">Simulation Hypotheses:</span>
                      {simulationResult.simulationNotes.map((note, i) => (
                        <p key={i}>• {note}</p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* 6. HISTORICAL ACCURACY & SNAPSHOTS TAB */}
        {/* ========================================================================= */}
        {activeSubTab === 'accuracy' && (
          <div className="space-y-6">
            {/* Accuracy Metrics */}
            {accuracy && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="p-4 bg-slate-800/80 rounded-xl border border-slate-700">
                  <span className="text-xs text-slate-400">Average Historical Accuracy:</span>
                  <div className="text-2xl font-bold text-emerald-400 mt-1">
                    {accuracy.averageAccuracyPercentage}%
                  </div>
                  <p className="text-xs text-slate-400 mt-1">Based on {accuracy.sampleSize} historical periods</p>
                </div>

                <div className="p-4 bg-slate-800/80 rounded-xl border border-slate-700">
                  <span className="text-xs text-slate-400">Average Absolute Variance:</span>
                  <div className="text-2xl font-bold text-white mt-1">
                    {formatUGX(accuracy.averageVarianceUGX)}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">Deviation between forecast and realized close</p>
                </div>

                <div className="p-4 bg-slate-800/80 rounded-xl border border-slate-700">
                  <span className="text-xs text-slate-400">Directional Model Bias:</span>
                  <div className="text-2xl font-bold text-indigo-300 mt-1">
                    {accuracy.forecastBias.replace(/_/g, ' ')}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {accuracy.overForecastCount} over vs {accuracy.underForecastCount} under
                  </p>
                </div>

                <div className="p-4 bg-slate-800/80 rounded-xl border border-slate-700">
                  <span className="text-xs text-slate-400">Committed Category Conversion:</span>
                  <div className="text-2xl font-bold text-emerald-400 mt-1">
                    {accuracy.categoryAccuracy.committedAccuracyPercentage}%
                  </div>
                  <p className="text-xs text-slate-400 mt-1">Realization rate of committed deals</p>
                </div>
              </div>
            )}

            {/* Historical Snapshots Table */}
            <div className="bg-slate-800/80 p-5 rounded-xl border border-slate-700/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Camera className="w-5 h-5 text-emerald-400" />
                  Historical Forecast Snapshots Audit Log
                </h3>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-900/80 text-slate-400 font-semibold border-b border-slate-700">
                    <tr>
                      <th className="p-3">Snapshot Date</th>
                      <th className="p-3">Period</th>
                      <th className="p-3 text-right">Quota</th>
                      <th className="p-3 text-right">Weighted Forecast</th>
                      <th className="p-3 text-right">Closed Won</th>
                      <th className="p-3 text-center">Attainment</th>
                      <th className="p-3">Captured By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {snapshots.map((snap) => (
                      <tr key={snap.id} className="hover:bg-slate-750/50">
                        <td className="p-3 font-semibold text-white">
                          {new Date(snap.snapshotDate).toLocaleDateString()}
                        </td>
                        <td className="p-3 text-slate-300">{snap.forecastPeriod}</td>
                        <td className="p-3 text-right text-slate-300">{formatUGX(snap.quotaUGX)}</td>
                        <td className="p-3 text-right text-indigo-300 font-medium">{formatUGX(snap.weightedForecastUGX)}</td>
                        <td className="p-3 text-right text-emerald-400 font-medium">{formatUGX(snap.closedRevenueUGX)}</td>
                        <td className="p-3 text-center">
                          <span className="px-2 py-0.5 rounded font-bold bg-slate-900 text-indigo-300 border border-slate-700">
                            {snap.projectedAttainmentPercentage}%
                          </span>
                        </td>
                        <td className="p-3 text-slate-400">{snap.createdByName || 'System User'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
