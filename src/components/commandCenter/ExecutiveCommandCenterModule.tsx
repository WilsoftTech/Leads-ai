import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  TrendingUp,
  AlertTriangle,
  Flame,
  CheckCircle2,
  Clock,
  Repeat,
  Compass,
  Layers,
  Sparkles,
  Search,
  Filter,
  BarChart3,
  Calendar,
  Users,
  Target,
  FileText,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Plus,
  Radio,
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
} from 'lucide-react';
import {
  ExecutiveCommandCenterOverview,
  CommercialHealthScore,
  ExecutiveKPIScorecard,
  ExecutiveRevenueOutlook,
  ExecutiveRiskMatrix,
  ExecutiveCustomerRetentionSummary,
  ExecutiveStrategicPortfolioSummary,
  ExecutiveSalesExecutionSummary,
  ExecutiveTerritoryProductSummary,
  PrioritizedExecutiveAction,
  AIExecutiveCommandBrief,
  ExecutiveSnapshot,
  ExecutiveSnapshotComparison,
  ForecastPeriodType,
  UserRole,
} from '../../types';
import {
  fetchExecutiveCommandCenter,
  generateExecutiveBrief,
  createExecutiveSnapshot,
} from '../../services/commandCenterApi';

interface ExecutiveCommandCenterModuleProps {
  currentUser?: {
    id: string;
    name: string;
    role: UserRole;
  };
  onNavigateTab?: (tab: string) => void;
}

export const ExecutiveCommandCenterModule: React.FC<ExecutiveCommandCenterModuleProps> = ({
  currentUser,
  onNavigateTab,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<
    | 'overview'
    | 'forecast'
    | 'risks'
    | 'retention'
    | 'portfolio'
    | 'execution'
    | 'territories'
    | 'actions'
    | 'ai-brief'
    | 'snapshots'
  >('overview');

  const [period, setPeriod] = useState<ForecastPeriodType>('THIS_MONTH');
  const [data, setData] = useState<ExecutiveCommandCenterOverview | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [generatingBrief, setGeneratingBrief] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Snapshot Creation Modal
  const [isSnapshotModalOpen, setIsSnapshotModalOpen] = useState(false);
  const [snapshotNotes, setSnapshotNotes] = useState('');
  const [creatingSnapshot, setCreatingSnapshot] = useState(false);

  // Filter States
  const [riskCategoryFilter, setRiskCategoryFilter] = useState<string>('ALL');
  const [riskSeverityFilter, setRiskSeverityFilter] = useState<string>('ALL');
  const [actionSourceFilter, setActionSourceFilter] = useState<string>('ALL');
  const [actionSafetyFilter, setActionSafetyFilter] = useState<string>('ALL');

  const loadData = async (isSilent = false) => {
    try {
      if (!isSilent) setLoading(true);
      else setRefreshing(true);
      const res = await fetchExecutiveCommandCenter({ period });
      setData(res);
    } catch (err: any) {
      console.error('[Command Center Load Error]', err);
      setStatusMessage({ type: 'error', text: err.message || 'Failed to load executive command center.' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [period]);

  const handleRefreshBrief = async () => {
    try {
      setGeneratingBrief(true);
      const brief = await generateExecutiveBrief({ period, refreshCache: true });
      if (data) {
        setData({ ...data, aiBrief: brief });
      }
      setStatusMessage({ type: 'success', text: 'Executive brief successfully generated and refreshed.' });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to generate advisory brief.' });
    } finally {
      setGeneratingBrief(false);
    }
  };

  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setCreatingSnapshot(true);
      await createExecutiveSnapshot({
        period,
        notes: snapshotNotes,
      });
      setIsSnapshotModalOpen(false);
      setSnapshotNotes('');
      setStatusMessage({ type: 'success', text: 'Executive operating snapshot captured successfully.' });
      loadData(true);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to create snapshot.' });
    } finally {
      setCreatingSnapshot(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px] p-8 space-y-4">
        <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
        <p className="text-gray-600 font-medium">Synthesizing Boona 91.8 FM Executive Intelligence...</p>
      </div>
    );
  }

  const health = data?.health;
  const scorecard = data?.scorecard;
  const outlook = data?.revenueOutlook;
  const risks = data?.riskMatrix;
  const retention = data?.customerRetention;
  const portfolio = data?.strategicPortfolio;
  const execution = data?.salesExecution;
  const territoryProduct = data?.territoryProduct;
  const actionQueue = data?.actionQueue || [];
  const aiBrief = data?.aiBrief;
  const snapshots = data?.snapshots;

  const getHealthBadgeClass = (classification?: string) => {
    switch (classification) {
      case 'EXCELLENT':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'HEALTHY':
        return 'bg-teal-100 text-teal-800 border-teal-300';
      case 'WATCH':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'AT_RISK':
        return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'CRITICAL':
        return 'bg-rose-100 text-rose-800 border-rose-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const getSeverityBadgeClass = (severity: string) => {
    switch (severity) {
      case 'CRITICAL':
        return 'bg-rose-100 text-rose-800 border-rose-200';
      case 'HIGH':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'MEDIUM':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getSafetyBadgeClass = (safety: string) => {
    switch (safety) {
      case 'INFORMATION_ONLY':
        return 'bg-slate-100 text-slate-700 border-slate-300';
      case 'RECOMMENDATION':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'SAFE_AUTOMATION':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'APPROVAL_REQUIRED':
        return 'bg-purple-100 text-purple-800 border-purple-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  // Filtered Risks
  const filteredRisks = (risks?.items || []).filter((r) => {
    if (riskCategoryFilter !== 'ALL' && r.category !== riskCategoryFilter) return false;
    if (riskSeverityFilter !== 'ALL' && r.severity !== riskSeverityFilter) return false;
    return true;
  });

  // Filtered Actions
  const filteredActions = actionQueue.filter((a) => {
    if (actionSourceFilter !== 'ALL' && a.source !== actionSourceFilter) return false;
    if (actionSafetyFilter !== 'ALL' && a.safetyClassification !== actionSafetyFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header & Controls Bar */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-indigo-50 text-indigo-700 rounded-lg">
                <Radio className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Executive Command Center & Commercial Decision Automation
                </h1>
                <p className="text-sm text-gray-500">
                  Unified commercial decision layer for Boona 91.8 FM — Western Uganda
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Period Selector */}
            <div className="flex items-center space-x-2 bg-gray-50 border border-gray-200 rounded-lg p-1">
              {(
                [
                  { id: 'THIS_MONTH', label: 'This Month' },
                  { id: 'NEXT_MONTH', label: 'Next Month' },
                  { id: 'THIS_QUARTER', label: 'This Qtr' },
                  { id: 'YEAR_TO_DATE', label: 'YTD' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPeriod(p.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    period === p.id
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Refresh Button */}
            <button
              onClick={() => loadData(true)}
              disabled={refreshing}
              className="flex items-center space-x-1 px-3 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Syncing...' : 'Sync'}</span>
            </button>

            {/* Snapshot Trigger (Manager/Admin) */}
            {(currentUser?.role === 'SALES_MANAGER' || currentUser?.role === 'ADMIN') && (
              <button
                onClick={() => setIsSnapshotModalOpen(true)}
                className="flex items-center space-x-1.5 px-3 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Save Snapshot</span>
              </button>
            )}
          </div>
        </div>

        {/* Status Notification */}
        {statusMessage && (
          <div
            className={`mt-4 p-3 rounded-lg text-xs font-medium flex items-center justify-between ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            <span>{statusMessage.text}</span>
            <button onClick={() => setStatusMessage(null)} className="text-gray-400 hover:text-gray-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Commercial Health Top Banner */}
        {health && scorecard && (
          <div className="mt-6 pt-6 border-t border-gray-100 grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Health Score Pill */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center space-x-4">
              <div className="flex flex-col items-center justify-center w-14 h-14 bg-white border border-slate-200 rounded-lg shadow-xs">
                <span className="text-xl font-black text-indigo-700">{health.overallScore}</span>
                <span className="text-[10px] text-gray-400 font-bold uppercase">/ 100</span>
              </div>
              <div className="space-y-1">
                <div className="text-xs text-gray-500 font-semibold uppercase tracking-wider">
                  Commercial Health
                </div>
                <div
                  className={`inline-block px-2 py-0.5 text-xs font-bold border rounded-full ${getHealthBadgeClass(
                    health.classification
                  )}`}
                >
                  {health.classification}
                </div>
              </div>
            </div>

            {/* Realized Revenue */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <div className="text-xs text-gray-500 font-semibold uppercase tracking-wider">
                Realized Revenue
              </div>
              <div className="text-lg font-bold text-gray-900">
                UGX {scorecard.actualClosedWonRevenueUGX.toLocaleString()}
              </div>
              <div className="text-xs text-gray-600">
                <span className="font-semibold text-indigo-600">
                  {scorecard.quotaAttainmentPercentage.toFixed(1)}%
                </span>{' '}
                of UGX {scorecard.quotaUGX.toLocaleString()} quota
              </div>
            </div>

            {/* Projected Forecast */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <div className="text-xs text-gray-500 font-semibold uppercase tracking-wider">
                Likely Forecast
              </div>
              <div className="text-lg font-bold text-gray-900">
                UGX {scorecard.forecastRevenueUGX.toLocaleString()}
              </div>
              <div className="text-xs text-gray-600">
                <span className="font-semibold text-teal-600">
                  {scorecard.pipelineCoverageRatio.toFixed(2)}x
                </span>{' '}
                pipeline coverage
              </div>
            </div>

            {/* Total Commercial Exposure */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <div className="text-xs text-gray-500 font-semibold uppercase tracking-wider">
                Exposure at Risk
              </div>
              <div className="text-lg font-bold text-rose-700">
                UGX {scorecard.revenueAtRiskUGX.toLocaleString()}
              </div>
              <div className="text-xs text-gray-600">
                Across {risks?.totalRisksCount || 0} active risk signals
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Sub-Tab Navigation */}
      <div className="border-b border-gray-200">
        <nav className="flex space-x-2 overflow-x-auto pb-1" aria-label="Executive Tabs">
          {[
            { id: 'overview', label: 'Commercial Health', icon: ShieldCheck },
            { id: 'forecast', label: 'Revenue & Forecast', icon: TrendingUp },
            { id: 'risks', label: 'Risk Matrix', icon: AlertTriangle, count: risks?.criticalRisksCount },
            { id: 'retention', label: 'Customer Retention', icon: Repeat },
            { id: 'portfolio', label: 'Strategic Portfolio', icon: Layers },
            { id: 'execution', label: 'Sales Execution', icon: Target },
            { id: 'territories', label: 'Territory & Product', icon: MapPin },
            { id: 'actions', label: 'Action Priorities', icon: Flame, count: actionQueue.length },
            { id: 'ai-brief', label: 'AI Executive Brief', icon: Sparkles },
            { id: 'snapshots', label: 'Snapshots & Variance', icon: Calendar },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id as any)}
                className={`flex items-center space-x-2 py-3 px-4 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-indigo-600 text-indigo-700 bg-indigo-50/40 rounded-t-lg'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span
                    className={`ml-1 px-1.5 py-0.5 text-[10px] rounded-full font-bold ${
                      isActive ? 'bg-indigo-600 text-white' : 'bg-gray-200 text-gray-700'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* SUB-VIEW 1: COMMERCIAL HEALTH OVERVIEW */}
      {activeSubTab === 'overview' && health && scorecard && (
        <div className="space-y-6">
          {/* 7-Factor Commercial Health Radar Card */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Deterministic Commercial Health Radar (7 Dimensions)
                </h3>
                <p className="text-xs text-gray-500">
                  Comprehensive mathematical assessment of Boona 91.8 FM commercial trajectory
                </p>
              </div>
              <div
                className={`px-3 py-1 text-xs font-bold border rounded-full ${getHealthBadgeClass(
                  health.classification
                )}`}
              >
                Status: {health.classification} ({health.overallScore}/100)
              </div>
            </div>

            {/* Factor Bars */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { label: 'Revenue Attainment (25%)', score: health.factors.revenueAttainmentScore, weight: '25%' },
                { label: 'Forecast Pipeline Coverage (20%)', score: health.factors.forecastConfidenceScore, weight: '20%' },
                { label: 'Pipeline Health & Velocity (15%)', score: health.factors.pipelineHealthScore, weight: '15%' },
                { label: 'Customer Retention Stability (15%)', score: health.factors.retentionStabilityScore, weight: '15%' },
                { label: 'Strategic Account Health (10%)', score: health.factors.strategicAccountHealthScore, weight: '10%' },
                { label: 'Sales Execution Discipline (10%)', score: health.factors.salesExecutionScore, weight: '10%' },
                { label: 'Strategic Initiative Progress (5%)', score: health.factors.initiativeProgressScore, weight: '5%' },
              ].map((f, idx) => (
                <div key={idx} className="p-3.5 bg-gray-50 border border-gray-200 rounded-lg space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-gray-700">{f.label}</span>
                    <span className="font-bold text-gray-900">{f.score}/100</span>
                  </div>
                  <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        f.score >= 80 ? 'bg-emerald-500' : f.score >= 60 ? 'bg-indigo-500' : f.score >= 40 ? 'bg-amber-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, f.score))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Strengths & Vulnerabilities Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-gray-100">
              <div className="p-4 bg-emerald-50/50 border border-emerald-200 rounded-lg space-y-2">
                <div className="flex items-center space-x-2 text-xs font-bold text-emerald-900 uppercase">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Key Commercial Strengths</span>
                </div>
                <ul className="space-y-1.5 text-xs text-emerald-950 list-disc list-inside">
                  {health.strengths.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>

              <div className="p-4 bg-amber-50/50 border border-amber-200 rounded-lg space-y-2">
                <div className="flex items-center space-x-2 text-xs font-bold text-amber-900 uppercase">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span>Identified Vulnerabilities</span>
                </div>
                <ul className="space-y-1.5 text-xs text-amber-950 list-disc list-inside">
                  {health.vulnerabilities.map((v, idx) => (
                    <li key={idx}>{v}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Full Executive KPI Scorecard Grid */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-gray-900">Executive Commercial KPI Scorecard</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {scorecard.kpis.map((kpi) => (
                <div key={kpi.id} className="p-4 border border-gray-200 rounded-lg bg-gray-50/50 space-y-1">
                  <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
                    <span>{kpi.label}</span>
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-bold rounded-md ${
                        kpi.status === 'ON_TRACK'
                          ? 'bg-emerald-100 text-emerald-800'
                          : kpi.status === 'WARNING'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {kpi.status}
                    </span>
                  </div>
                  <div className="text-xl font-black text-gray-900">{kpi.formattedValue}</div>
                  <div className="text-[11px] text-gray-500 truncate" title={kpi.source}>
                    Source: {kpi.source}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: REVENUE & FORECAST OUTLOOK */}
      {activeSubTab === 'forecast' && outlook && (
        <div className="space-y-6">
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-gray-900">Executive Revenue Pacing & Forecast Models</h3>
                <p className="text-xs text-gray-500">Period: {outlook.periodLabel}</p>
              </div>
              <div className="flex items-center space-x-2 text-xs font-semibold bg-gray-100 px-3 py-1 rounded-lg">
                <span>Directional Confidence:</span>
                <span className="text-indigo-600 font-bold">{outlook.directionalBias}</span>
                <span className="text-gray-400">({outlook.historicalAccuracyPercent}% accuracy)</span>
              </div>
            </div>

            {/* Forecast Tier Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="text-xs font-bold text-gray-500 uppercase">1. Realized Revenue</div>
                <div className="text-xl font-black text-gray-900">
                  UGX {outlook.actualRevenueUGX.toLocaleString()}
                </div>
                <div className="text-xs text-gray-600">Closed-Won contract commitments</div>
              </div>

              <div className="p-4 bg-indigo-50/50 border border-indigo-200 rounded-xl space-y-2">
                <div className="text-xs font-bold text-indigo-700 uppercase">2. Committed Forecast</div>
                <div className="text-xl font-black text-indigo-900">
                  UGX {outlook.committedForecastUGX.toLocaleString()}
                </div>
                <div className="text-xs text-indigo-800">Won + High-probability commits (&gt;75%)</div>
              </div>

              <div className="p-4 bg-teal-50/50 border border-teal-200 rounded-xl space-y-2">
                <div className="text-xs font-bold text-teal-700 uppercase">3. Likely Forecast</div>
                <div className="text-xl font-black text-teal-900">
                  UGX {outlook.likelyForecastUGX.toLocaleString()}
                </div>
                <div className="text-xs text-teal-800">Stage-weighted pipeline model</div>
              </div>

              <div className="p-4 bg-purple-50/50 border border-purple-200 rounded-xl space-y-2">
                <div className="text-xs font-bold text-purple-700 uppercase">4. Upside Ceiling</div>
                <div className="text-xl font-black text-purple-900">
                  UGX {outlook.upsideForecastUGX.toLocaleString()}
                </div>
                <div className="text-xs text-purple-800">100% conversion of all active deals</div>
              </div>
            </div>

            {/* Pacing vs Quota Bar */}
            <div className="p-5 bg-gray-50 border border-gray-200 rounded-xl space-y-3">
              <div className="flex justify-between items-center text-xs">
                <span className="font-bold text-gray-700">Station Quota Progress Target</span>
                <span className="font-bold text-gray-900">
                  UGX {outlook.actualRevenueUGX.toLocaleString()} / UGX {outlook.quotaUGX.toLocaleString()} (
                  {outlook.projectedAttainmentPercent.toFixed(1)}%)
                </span>
              </div>
              <div className="w-full bg-gray-200 h-3.5 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 rounded-full transition-all"
                  style={{ width: `${Math.min(100, outlook.projectedAttainmentPercent)}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-gray-500">
                <span>Remaining Gap: UGX {outlook.gapUGX.toLocaleString()}</span>
                <span>Pipeline Coverage: {outlook.coverageRatio.toFixed(2)}x</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 3: EXECUTIVE RISK MATRIX */}
      {activeSubTab === 'risks' && risks && (
        <div className="space-y-6">
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-gray-900">Commercial Risk Matrix</h3>
                <p className="text-xs text-gray-500">
                  Consolidated financial vulnerabilities across Pipeline, Renewals, Strategic Accounts, and Execution
                </p>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={riskCategoryFilter}
                  onChange={(e) => setRiskCategoryFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
                >
                  <option value="ALL">All Categories</option>
                  <option value="PIPELINE">Pipeline</option>
                  <option value="RENEWALS">Renewals</option>
                  <option value="STRATEGIC_ACCOUNTS">Strategic Accounts</option>
                  <option value="SALES_EXECUTION">Sales Execution</option>
                  <option value="STRATEGIC_INITIATIVES">Strategic Initiatives</option>
                </select>

                <select
                  value={riskSeverityFilter}
                  onChange={(e) => setRiskSeverityFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
                >
                  <option value="ALL">All Severities</option>
                  <option value="CRITICAL">Critical</option>
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                </select>
              </div>
            </div>

            {/* Risk Items Table */}
            <div className="overflow-x-auto border border-gray-200 rounded-xl">
              <table className="w-full text-left text-xs text-gray-600">
                <thead className="bg-gray-50 text-gray-700 font-bold border-b border-gray-200">
                  <tr>
                    <th className="p-3">Severity</th>
                    <th className="p-3">Risk Title & Rationale</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Financial Exposure</th>
                    <th className="p-3">Owner</th>
                    <th className="p-3">Recommended Intervention</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredRisks.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-gray-500">
                        No commercial risk items match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredRisks.map((item) => (
                      <tr key={item.id} className="hover:bg-gray-50/50">
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold border rounded-full ${getSeverityBadgeClass(
                              item.severity
                            )}`}
                          >
                            {item.severity}
                          </span>
                        </td>
                        <td className="p-3 max-w-xs">
                          <div className="font-semibold text-gray-900">{item.title}</div>
                          <div className="text-[11px] text-gray-500">{item.reason}</div>
                        </td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 text-[10px] font-semibold bg-gray-100 text-gray-700 rounded-md">
                            {item.category}
                          </span>
                        </td>
                        <td className="p-3 font-bold text-gray-900">
                          UGX {item.financialExposureUGX.toLocaleString()}
                        </td>
                        <td className="p-3">
                          <div className="text-gray-900 font-medium">{item.owner.name}</div>
                          <div className="text-[10px] text-gray-400">{item.owner.role}</div>
                        </td>
                        <td className="p-3 text-[11px] text-indigo-900 font-medium max-w-xs">
                          {item.recommendedIntervention}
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

      {/* SUB-VIEW 4: CUSTOMER RETENTION */}
      {activeSubTab === 'retention' && retention && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 bg-white border border-gray-200 rounded-xl space-y-1 shadow-sm">
              <div className="text-xs font-bold text-gray-500 uppercase">Upcoming Renewals (Next 30 Days)</div>
              <div className="text-2xl font-black text-gray-900">{retention.upcomingRenewalsCount}</div>
              <div className="text-xs text-rose-600 font-semibold">
                {retention.renewalCriticalCount} Critical / {retention.renewalUrgentCount} Urgent
              </div>
            </div>

            <div className="p-5 bg-white border border-gray-200 rounded-xl space-y-1 shadow-sm">
              <div className="text-xs font-bold text-gray-500 uppercase">Renewal Revenue at Risk</div>
              <div className="text-2xl font-black text-rose-700">
                UGX {retention.revenueAtRiskUGX.toLocaleString()}
              </div>
              <div className="text-xs text-gray-500">Churn risk exposure: UGX {retention.churnRiskUGX.toLocaleString()}</div>
            </div>

            <div className="p-5 bg-white border border-gray-200 rounded-xl space-y-1 shadow-sm">
              <div className="text-xs font-bold text-gray-500 uppercase">Expansion Pipeline Potential</div>
              <div className="text-2xl font-black text-teal-700">
                UGX {retention.expansionPotentialUGX.toLocaleString()}
              </div>
              <div className="text-xs text-gray-500">{retention.expansionOpportunitiesCount} verified growth opportunities</div>
            </div>
          </div>

          {/* Health Tier Distribution */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-gray-900">Customer Health Tier Distribution</h3>
            <div className="grid grid-cols-5 gap-3 text-center">
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                <div className="text-lg font-black text-emerald-800">{retention.healthDistribution.thriving}</div>
                <div className="text-[11px] font-semibold text-emerald-700">Thriving (80+)</div>
              </div>
              <div className="p-3 bg-teal-50 border border-teal-200 rounded-lg">
                <div className="text-lg font-black text-teal-800">{retention.healthDistribution.healthy}</div>
                <div className="text-[11px] font-semibold text-teal-700">Healthy (65-79)</div>
              </div>
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <div className="text-lg font-black text-amber-800">{retention.healthDistribution.watch}</div>
                <div className="text-[11px] font-semibold text-amber-700">Watch (50-64)</div>
              </div>
              <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                <div className="text-lg font-black text-orange-800">{retention.healthDistribution.atRisk}</div>
                <div className="text-[11px] font-semibold text-orange-700">At Risk (35-49)</div>
              </div>
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg">
                <div className="text-lg font-black text-rose-800">{retention.healthDistribution.critical}</div>
                <div className="text-[11px] font-semibold text-rose-700">Critical (&lt;35)</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 5: STRATEGIC PORTFOLIO */}
      {activeSubTab === 'portfolio' && portfolio && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 bg-white border border-gray-200 rounded-xl space-y-1 shadow-sm">
              <div className="text-xs font-bold text-gray-500 uppercase">HHI Concentration Index</div>
              <div className="text-2xl font-black text-gray-900">{portfolio.hhiConcentrationIndex.toFixed(3)}</div>
              <div className="text-xs font-semibold text-indigo-600">
                Risk Level: {portfolio.concentrationRiskLevel}
              </div>
            </div>

            <div className="p-5 bg-white border border-gray-200 rounded-xl space-y-1 shadow-sm">
              <div className="text-xs font-bold text-gray-500 uppercase">Top 5 Advertisers Share</div>
              <div className="text-2xl font-black text-gray-900">
                {portfolio.top5ConcentrationPercentage.toFixed(1)}%
              </div>
              <div className="text-xs text-gray-500">Top Account: UGX {portfolio.topCustomerRevenueShareUGX.toLocaleString()}</div>
            </div>

            <div className="p-5 bg-white border border-gray-200 rounded-xl space-y-1 shadow-sm">
              <div className="text-xs font-bold text-gray-500 uppercase">Whitespace Expansion Pipeline</div>
              <div className="text-2xl font-black text-teal-700">
                UGX {portfolio.totalWhitespacePotentialUGX.toLocaleString()}
              </div>
              <div className="text-xs text-gray-500">{portfolio.totalWhitespaceOpportunitiesCount} untapped broadcast slots</div>
            </div>
          </div>

          {/* Account Tier Breakdown */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-gray-900">Account Tier Segmentation</h3>
            <div className="grid grid-cols-4 gap-4 text-center">
              <div className="p-4 border border-indigo-200 bg-indigo-50/50 rounded-lg">
                <div className="text-xl font-bold text-indigo-900">{portfolio.tier1AccountsCount}</div>
                <div className="text-xs font-semibold text-indigo-700">Tier 1: Enterprise</div>
              </div>
              <div className="p-4 border border-teal-200 bg-teal-50/50 rounded-lg">
                <div className="text-xl font-bold text-teal-900">{portfolio.tier2AccountsCount}</div>
                <div className="text-xs font-semibold text-teal-700">Tier 2: Strategic</div>
              </div>
              <div className="p-4 border border-blue-200 bg-blue-50/50 rounded-lg">
                <div className="text-xl font-bold text-blue-900">{portfolio.tier3AccountsCount}</div>
                <div className="text-xs font-semibold text-blue-700">Tier 3: Growth SME</div>
              </div>
              <div className="p-4 border border-slate-200 bg-slate-50/50 rounded-lg">
                <div className="text-xl font-bold text-slate-900">{portfolio.tier4AccountsCount}</div>
                <div className="text-xs font-semibold text-slate-700">Tier 4: Developing</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 6: SALES EXECUTION */}
      {activeSubTab === 'execution' && execution && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-4 bg-white border border-gray-200 rounded-xl space-y-1 shadow-sm">
              <div className="text-xs font-bold text-gray-500 uppercase">Follow-Up Completion</div>
              <div className="text-xl font-black text-gray-900">{execution.followUpCompletionRate}%</div>
            </div>
            <div className="p-4 bg-white border border-gray-200 rounded-xl space-y-1 shadow-sm">
              <div className="text-xs font-bold text-gray-500 uppercase">Overdue Touchpoints</div>
              <div className="text-xl font-black text-rose-700">{execution.overdueFollowUpsCount}</div>
            </div>
            <div className="p-4 bg-white border border-gray-200 rounded-xl space-y-1 shadow-sm">
              <div className="text-xs font-bold text-gray-500 uppercase">Funnel Conversion Rate</div>
              <div className="text-xl font-black text-indigo-700">{execution.conversionRatePercent}%</div>
            </div>
            <div className="p-4 bg-white border border-gray-200 rounded-xl space-y-1 shadow-sm">
              <div className="text-xs font-bold text-gray-500 uppercase">Actions Dispatched</div>
              <div className="text-xl font-black text-teal-700">{execution.nextBestActionsPendingCount}</div>
            </div>
          </div>

          {/* Rep Attainment Table */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-gray-900">Commercial Sales Rep Attainment</h3>
            <div className="overflow-x-auto border border-gray-200 rounded-xl">
              <table className="w-full text-left text-xs text-gray-600">
                <thead className="bg-gray-50 text-gray-700 font-bold border-b border-gray-200">
                  <tr>
                    <th className="p-3">Salesperson</th>
                    <th className="p-3">Closed Won (UGX)</th>
                    <th className="p-3">Monthly Quota</th>
                    <th className="p-3">Attainment %</th>
                    <th className="p-3">Open Pipeline</th>
                    <th className="p-3">Open Deals</th>
                    <th className="p-3">Overdue Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {execution.repAttainmentSummary.map((rep) => (
                    <tr key={rep.repId} className="hover:bg-gray-50/50">
                      <td className="p-3 font-semibold text-gray-900">{rep.repName}</td>
                      <td className="p-3 font-bold text-gray-900">UGX {rep.closedWonUGX.toLocaleString()}</td>
                      <td className="p-3">UGX {rep.quotaUGX.toLocaleString()}</td>
                      <td className="p-3">
                        <span
                          className={`font-bold ${
                            rep.attainmentPercent >= 80
                              ? 'text-emerald-600'
                              : rep.attainmentPercent >= 50
                              ? 'text-amber-600'
                              : 'text-rose-600'
                          }`}
                        >
                          {rep.attainmentPercent.toFixed(1)}%
                        </span>
                      </td>
                      <td className="p-3">UGX {rep.pipelineUGX.toLocaleString()}</td>
                      <td className="p-3">{rep.openDealsCount}</td>
                      <td className="p-3">
                        {rep.overdueFollowUpsCount > 0 ? (
                          <span className="text-rose-600 font-bold">{rep.overdueFollowUpsCount} overdue</span>
                        ) : (
                          <span className="text-emerald-600 font-medium">On-time</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 7: TERRITORY & PRODUCT */}
      {activeSubTab === 'territories' && territoryProduct && (
        <div className="space-y-6">
          {/* Territories Table */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-gray-900">Western Uganda Core Districts Performance</h3>
            <div className="overflow-x-auto border border-gray-200 rounded-xl">
              <table className="w-full text-left text-xs text-gray-600">
                <thead className="bg-gray-50 text-gray-700 font-bold border-b border-gray-200">
                  <tr>
                    <th className="p-3">District</th>
                    <th className="p-3">Realized Revenue</th>
                    <th className="p-3">Quota</th>
                    <th className="p-3">Attainment %</th>
                    <th className="p-3">Open Pipeline</th>
                    <th className="p-3">Revenue at Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {territoryProduct.territories.map((t) => (
                    <tr key={t.territoryName} className="hover:bg-gray-50/50">
                      <td className="p-3 font-semibold text-gray-900">{t.territoryName}</td>
                      <td className="p-3 font-bold text-gray-900">UGX {t.revenueUGX.toLocaleString()}</td>
                      <td className="p-3">UGX {t.quotaUGX.toLocaleString()}</td>
                      <td className="p-3 font-bold text-indigo-600">{t.attainmentPercent.toFixed(1)}%</td>
                      <td className="p-3">UGX {t.pipelineUGX.toLocaleString()}</td>
                      <td className="p-3 text-rose-600 font-semibold">UGX {t.revenueAtRiskUGX.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Radio Products Table */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-gray-900">Standard Radio Broadcast Product Mix</h3>
            <div className="overflow-x-auto border border-gray-200 rounded-xl">
              <table className="w-full text-left text-xs text-gray-600">
                <thead className="bg-gray-50 text-gray-700 font-bold border-b border-gray-200">
                  <tr>
                    <th className="p-3">Product / Service</th>
                    <th className="p-3">Realized Revenue</th>
                    <th className="p-3">Attainment %</th>
                    <th className="p-3">Open Pipeline</th>
                    <th className="p-3">Deal Count</th>
                    <th className="p-3">Revenue Share %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {territoryProduct.products.map((p) => (
                    <tr key={p.productType} className="hover:bg-gray-50/50">
                      <td className="p-3 font-semibold text-gray-900">{p.productName}</td>
                      <td className="p-3 font-bold text-gray-900">UGX {p.revenueUGX.toLocaleString()}</td>
                      <td className="p-3 font-bold text-indigo-600">{p.attainmentPercent.toFixed(1)}%</td>
                      <td className="p-3">UGX {p.pipelineUGX.toLocaleString()}</td>
                      <td className="p-3">{p.dealCount}</td>
                      <td className="p-3 font-semibold">{p.shareOfTotalRevenuePercent.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 8: ACTION PRIORITIES */}
      {activeSubTab === 'actions' && (
        <div className="space-y-6">
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-gray-900">Prioritized Executive Commercial Actions</h3>
                <p className="text-xs text-gray-500">
                  Deterministically ordered commercial interventions across Radar, Retention, and Strategic Initiatives
                </p>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={actionSourceFilter}
                  onChange={(e) => setActionSourceFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
                >
                  <option value="ALL">All Sources</option>
                  <option value="OPPORTUNITY_RADAR">Opportunity Radar</option>
                  <option value="RETENTION">Retention & Renewals</option>
                  <option value="STRATEGIC_INITIATIVES">Strategic Initiatives</option>
                </select>

                <select
                  value={actionSafetyFilter}
                  onChange={(e) => setActionSafetyFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
                >
                  <option value="ALL">All Safety Levels</option>
                  <option value="INFORMATION_ONLY">Information Only</option>
                  <option value="RECOMMENDATION">Recommendation</option>
                  <option value="SAFE_AUTOMATION">Safe Automation</option>
                  <option value="APPROVAL_REQUIRED">Approval Required</option>
                </select>
              </div>
            </div>

            {/* Actions List */}
            <div className="space-y-3">
              {filteredActions.length === 0 ? (
                <div className="p-8 text-center text-gray-500 border border-gray-200 rounded-xl">
                  No prioritized executive actions found.
                </div>
              ) : (
                filteredActions.map((action, idx) => (
                  <div
                    key={action.actionId}
                    className="p-4 border border-gray-200 rounded-xl bg-gray-50/50 hover:bg-gray-50 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 max-w-2xl">
                      <div className="flex items-center space-x-2">
                        <span className="flex items-center justify-center w-5 h-5 bg-indigo-100 text-indigo-700 text-xs font-bold rounded-full">
                          {idx + 1}
                        </span>
                        <h4 className="text-sm font-bold text-gray-900">{action.title}</h4>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold border rounded-full ${getSeverityBadgeClass(
                            action.severity
                          )}`}
                        >
                          {action.severity}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold border rounded-full ${getSafetyBadgeClass(
                            action.safetyClassification
                          )}`}
                        >
                          {action.safetyClassification}
                        </span>
                      </div>
                      <p className="text-xs text-gray-600">{action.rationale}</p>
                      <div className="flex items-center space-x-4 text-[11px] text-gray-500">
                        <span>Owner: <strong className="text-gray-700">{action.owner.name}</strong></span>
                        <span>Channel: <strong className="text-indigo-600">{action.recommendedChannel}</strong></span>
                        <span>Due: {new Date(action.dueAt).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <div className="flex flex-col md:items-end space-y-2 min-w-[160px]">
                      <div className="text-xs text-gray-500">Financial Impact</div>
                      <div className="text-base font-black text-gray-900">
                        UGX {action.financialImpactUGX.toLocaleString()}
                      </div>
                      {action.existingWorkflowTarget && onNavigateTab && (
                        <button
                          onClick={() => onNavigateTab(action.existingWorkflowTarget!.module)}
                          className="px-3 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors inline-flex items-center space-x-1"
                        >
                          <span>Execute Workflow</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 9: AI EXECUTIVE BRIEF */}
      {activeSubTab === 'ai-brief' && (
        <div className="space-y-6">
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center space-x-2">
                  <Sparkles className="w-5 h-5 text-indigo-600" />
                  <h3 className="text-base font-bold text-gray-900">
                    Advisory AI Executive Command Brief
                  </h3>
                </div>
                <p className="text-xs text-gray-500">
                  Grounded, non-mutating executive intelligence briefing for Boona 91.8 FM commercial leadership
                </p>
              </div>

              <button
                onClick={handleRefreshBrief}
                disabled={generatingBrief}
                className="flex items-center space-x-1.5 px-3 py-2 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${generatingBrief ? 'animate-spin' : ''}`} />
                <span>{generatingBrief ? 'Synthesizing...' : 'Regenerate Brief'}</span>
              </button>
            </div>

            {aiBrief && (
              <div className="space-y-6">
                {/* Executive Summary */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <div className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                    Operating Executive Summary
                  </div>
                  <p className="text-sm text-gray-800 leading-relaxed">{aiBrief.executiveSummary}</p>
                </div>

                {/* Grounded Epistemic Claims Ledger */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Grounded Epistemic Claims Ledger
                  </h4>
                  <div className="space-y-2">
                    {aiBrief.claims.map((claim, idx) => {
                      const tagColor =
                        claim.type === 'FACT'
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : claim.type === 'OBSERVATION'
                          ? 'bg-blue-100 text-blue-800 border-blue-300'
                          : claim.type === 'INFERENCE'
                          ? 'bg-purple-100 text-purple-800 border-purple-300'
                          : 'bg-amber-100 text-amber-800 border-amber-300';
                      return (
                        <div
                          key={idx}
                          className="p-3.5 bg-gray-50/50 border border-gray-200 rounded-lg space-y-1.5"
                        >
                          <div className="flex items-center space-x-2">
                            <span className={`px-2 py-0.5 text-[10px] font-black border rounded-md ${tagColor}`}>
                              {claim.tag}
                            </span>
                            <span className="text-xs font-bold text-gray-900">{claim.statement}</span>
                          </div>
                          <div className="text-[11px] text-gray-500">
                            Grounding Evidence: {claim.groundingEvidence}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Recommended Actions from Brief */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Key Executive Recommendations
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {aiBrief.recommendedExecutiveActions.map((rec, idx) => (
                      <div key={idx} className="p-3 bg-indigo-50/40 border border-indigo-100 rounded-lg space-y-1">
                        <div className="font-semibold text-xs text-indigo-950">{rec.action}</div>
                        <div className="flex justify-between text-[11px] text-indigo-700">
                          <span>Owner: {rec.ownerRole}</span>
                          <span>Impact: UGX {rec.financialImpactUGX.toLocaleString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-VIEW 10: HISTORICAL SNAPSHOTS */}
      {activeSubTab === 'snapshots' && snapshots && (
        <div className="space-y-6">
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-gray-900">Historical Executive Snapshots & Trends</h3>
                <p className="text-xs text-gray-500">
                  Immutable period baselines for tracking commercial health and revenue progression over time
                </p>
              </div>

              {(currentUser?.role === 'SALES_MANAGER' || currentUser?.role === 'ADMIN') && (
                <button
                  onClick={() => setIsSnapshotModalOpen(true)}
                  className="flex items-center space-x-1.5 px-3 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create New Snapshot</span>
                </button>
              )}
            </div>

            {/* Comparison Card */}
            {snapshots.comparison && (
              <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-gray-700 uppercase">Period-Over-Period Trend</span>
                  <span
                    className={`font-bold px-2 py-0.5 rounded-full text-xs ${
                      snapshots.comparison.directionalTrend === 'IMPROVING'
                        ? 'bg-emerald-100 text-emerald-800'
                        : snapshots.comparison.directionalTrend === 'DETERIORATING'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}
                  >
                    Trend: {snapshots.comparison.directionalTrend}
                  </span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
                  <div>
                    <div className="text-[11px] text-gray-500">Health Score Variance</div>
                    <div className="text-base font-bold text-gray-900">
                      {snapshots.comparison.healthScoreVariancePoints > 0 ? '+' : ''}
                      {snapshots.comparison.healthScoreVariancePoints} pts
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-gray-500">Revenue Variance</div>
                    <div className="text-base font-bold text-gray-900">
                      {snapshots.comparison.revenueVarianceUGX >= 0 ? '+' : ''}UGX{' '}
                      {snapshots.comparison.revenueVarianceUGX.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-gray-500">Attainment Delta</div>
                    <div className="text-base font-bold text-gray-900">
                      {snapshots.comparison.attainmentVariancePoints >= 0 ? '+' : ''}
                      {snapshots.comparison.attainmentVariancePoints}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-gray-500">Risk Variance</div>
                    <div className="text-base font-bold text-gray-900">
                      {snapshots.comparison.riskVarianceUGX >= 0 ? '+' : ''}UGX{' '}
                      {snapshots.comparison.riskVarianceUGX.toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Snapshots Table */}
            <div className="overflow-x-auto border border-gray-200 rounded-xl">
              <table className="w-full text-left text-xs text-gray-600">
                <thead className="bg-gray-50 text-gray-700 font-bold border-b border-gray-200">
                  <tr>
                    <th className="p-3">Snapshot Date</th>
                    <th className="p-3">Period</th>
                    <th className="p-3">Commercial Health</th>
                    <th className="p-3">Realized Revenue</th>
                    <th className="p-3">Attainment %</th>
                    <th className="p-3">Pipeline Value</th>
                    <th className="p-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {([snapshots.latest, snapshots.previous].filter(Boolean) as ExecutiveSnapshot[]).map((snap) => (
                    <tr key={snap.id} className="hover:bg-gray-50/50">
                      <td className="p-3 font-semibold text-gray-900">
                        {new Date(snap.snapshotDate).toLocaleDateString()}
                      </td>
                      <td className="p-3">{snap.period}</td>
                      <td className="p-3 font-bold text-indigo-700">
                        {snap.commercialHealthScore}/100 ({snap.commercialHealthClassification})
                      </td>
                      <td className="p-3 font-bold text-gray-900">
                        UGX {snap.actualClosedWonRevenueUGX.toLocaleString()}
                      </td>
                      <td className="p-3 font-semibold">{snap.attainmentPercentage.toFixed(1)}%</td>
                      <td className="p-3">UGX {snap.pipelineValueUGX.toLocaleString()}</td>
                      <td className="p-3 text-[11px] text-gray-500 max-w-xs truncate">{snap.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Snapshot Creation Modal */}
      {isSnapshotModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-gray-900">Capture Executive Snapshot</h3>
              <button onClick={() => setIsSnapshotModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-gray-500">
              Captures an immutable commercial baseline for period <strong>{period}</strong>.
            </p>

            <form onSubmit={handleCreateSnapshot} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Snapshot Context / Notes</label>
                <textarea
                  value={snapshotNotes}
                  onChange={(e) => setSnapshotNotes(e.target.value)}
                  placeholder="e.g. End of month commercial reconciliation and agricultural harvest campaign sign-off."
                  rows={3}
                  className="w-full text-xs p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSnapshotModalOpen(false)}
                  className="px-3 py-2 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingSnapshot}
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs disabled:opacity-50"
                >
                  {creatingSnapshot ? 'Saving...' : 'Save Snapshot'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
