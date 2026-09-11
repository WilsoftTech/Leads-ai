import React, { useState, useEffect } from 'react';
import {
  CommercialPerformanceOverview,
  PerformanceCorrectiveAction,
  ManagementIntervention,
  RootCauseDiagnosis,
  ExecutiveAttentionItem,
  UserRole,
} from '../../types';
import {
  fetchCommercialPerformanceOverview,
  finalizeWeeklyBusinessReviewApi,
  createCorrectiveActionApi,
  completeCorrectiveActionApi,
  createManagementInterventionApi,
  closeManagementInterventionApi,
  fetchAIPerformanceAdvisorBrief,
} from '../../services/performanceApi';
import { ScorecardSection } from './ScorecardSection';
import { DailyControlRoomSection } from './DailyControlRoomSection';
import { WbrSection } from './WbrSection';
import { RootCausesSection } from './RootCausesSection';
import { CorrectiveActionsSection } from './CorrectiveActionsSection';
import { InterventionsSection } from './InterventionsSection';
import { ExecutiveAttentionSection } from './ExecutiveAttentionSection';
import { HeatmapSection } from './HeatmapSection';
import { AIPerformanceAdvisorModal } from './AIPerformanceAdvisorModal';
import {
  Gauge,
  Calendar,
  Sparkles,
  RefreshCw,
  Award,
  Layers,
  AlertOctagon,
  TrendingUp,
  FileCheck,
  CheckCircle2,
} from 'lucide-react';

interface PerformanceDashboardProps {
  userRole?: UserRole;
  userName?: string;
  userId?: string;
}

export const PerformanceDashboard: React.FC<PerformanceDashboardProps> = ({
  userRole = 'SALES_MANAGER',
  userName = 'Dickson Nuwabiine',
  userId = 'usr_manager_1',
}) => {
  const [overview, setOverview] = useState<CommercialPerformanceOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<
    'scorecard' | 'daily' | 'wbr' | 'rootcauses' | 'actions' | 'interventions' | 'attention' | 'heatmap'
  >('scorecard');
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadData = async () => {
    try {
      setError(null);
      const data = await fetchCommercialPerformanceOverview();
      setOverview(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load performance data');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadData();
  };

  const handleFinalizeWbr = async (reviewId: string) => {
    await finalizeWeeklyBusinessReviewApi(reviewId);
    await loadData();
  };

  const handleCreateAction = async (action: Partial<PerformanceCorrectiveAction>) => {
    await createCorrectiveActionApi(action);
    await loadData();
  };

  const handleCompleteAction = async (actionId: string, outcomeMetrics: Record<string, any>, notes?: string) => {
    await completeCorrectiveActionApi(actionId, outcomeMetrics, notes);
    await loadData();
  };

  const handleCreateIntervention = async (payload: Partial<ManagementIntervention>) => {
    await createManagementInterventionApi(payload);
    await loadData();
  };

  const handleCloseIntervention = async (id: string, resultClassification: any, notes: string) => {
    await closeManagementInterventionApi(id, resultClassification, notes);
    await loadData();
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-3">
        <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
        <span className="text-sm font-bold text-slate-700">Loading Commercial Performance OS...</span>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl space-y-3">
        <h3 className="text-base font-bold text-red-800">Unable to load Commercial Performance</h3>
        <p className="text-xs text-red-600">{error || 'Unknown error occurred'}</p>
        <button
          onClick={handleRefresh}
          className="px-4 py-2 bg-red-600 text-white font-bold text-xs rounded-lg hover:bg-red-700"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div id="commercial-performance-operating-system" className="space-y-6 pb-12">
      {/* Top OS Header Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-black uppercase tracking-wider">
              Phase 19 Commercial OS
            </span>
            <span className="text-xs font-semibold text-slate-500">
              Boona FM 91.8 • Continuous Optimization Loop
            </span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1">
            Commercial Performance Operating System
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Deterministic management control room connecting planning, execution, and revenue realization
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsAIModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-lg text-xs font-bold transition-all shadow-2xs"
          >
            <Sparkles className="w-4 h-4 text-purple-600" />
            <span>AI Advisor Brief</span>
          </button>

          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 text-xs font-bold">
        <button
          onClick={() => setActiveTab('scorecard')}
          className={`px-3.5 py-2 rounded-t-lg transition-all border-b-2 whitespace-nowrap ${
            activeTab === 'scorecard'
              ? 'border-blue-600 text-blue-600 bg-white shadow-2xs'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Performance Scorecard (11D)
        </button>

        <button
          onClick={() => setActiveTab('daily')}
          className={`px-3.5 py-2 rounded-t-lg transition-all border-b-2 whitespace-nowrap ${
            activeTab === 'daily'
              ? 'border-blue-600 text-blue-600 bg-white shadow-2xs'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Daily Control Room
        </button>

        <button
          onClick={() => setActiveTab('wbr')}
          className={`px-3.5 py-2 rounded-t-lg transition-all border-b-2 whitespace-nowrap ${
            activeTab === 'wbr'
              ? 'border-blue-600 text-blue-600 bg-white shadow-2xs'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Weekly Business Review (WBR)
        </button>

        <button
          onClick={() => setActiveTab('rootcauses')}
          className={`px-3.5 py-2 rounded-t-lg transition-all border-b-2 whitespace-nowrap ${
            activeTab === 'rootcauses'
              ? 'border-blue-600 text-blue-600 bg-white shadow-2xs'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Root-Cause Diagnoses ({overview.rootCauses.length})
        </button>

        <button
          onClick={() => setActiveTab('actions')}
          className={`px-3.5 py-2 rounded-t-lg transition-all border-b-2 whitespace-nowrap ${
            activeTab === 'actions'
              ? 'border-blue-600 text-blue-600 bg-white shadow-2xs'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Corrective Actions ({overview.correctiveActions.length})
        </button>

        <button
          onClick={() => setActiveTab('interventions')}
          className={`px-3.5 py-2 rounded-t-lg transition-all border-b-2 whitespace-nowrap ${
            activeTab === 'interventions'
              ? 'border-blue-600 text-blue-600 bg-white shadow-2xs'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Management Interventions ({overview.interventions.length})
        </button>

        <button
          onClick={() => setActiveTab('attention')}
          className={`px-3.5 py-2 rounded-t-lg transition-all border-b-2 whitespace-nowrap ${
            activeTab === 'attention'
              ? 'border-blue-600 text-blue-600 bg-white shadow-2xs'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Executive Attention ({overview.executiveAttentionQueue.length})
        </button>

        <button
          onClick={() => setActiveTab('heatmap')}
          className={`px-3.5 py-2 rounded-t-lg transition-all border-b-2 whitespace-nowrap ${
            activeTab === 'heatmap'
              ? 'border-blue-600 text-blue-600 bg-white shadow-2xs'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Performance Heatmap
        </button>
      </div>

      {/* Render Active View */}
      {activeTab === 'scorecard' && (
        <ScorecardSection scorecard={overview.scorecard} />
      )}

      {activeTab === 'daily' && (
        <DailyControlRoomSection controlRoom={overview.dailyControlRoom} />
      )}

      {activeTab === 'wbr' && (
        <WbrSection
          wbr={overview.weeklyBusinessReview}
          userRole={userRole}
          onFinalizeReview={handleFinalizeWbr}
        />
      )}

      {activeTab === 'rootcauses' && (
        <RootCausesSection
          rootCauses={overview.rootCauses}
          onCreateActionFromDiagnosis={(diag) => {
            setActiveTab('actions');
          }}
        />
      )}

      {activeTab === 'actions' && (
        <CorrectiveActionsSection
          actions={overview.correctiveActions}
          userRole={userRole}
          onCreateAction={handleCreateAction}
          onCompleteAction={handleCompleteAction}
        />
      )}

      {activeTab === 'interventions' && (
        <InterventionsSection
          interventions={overview.interventions}
          userRole={userRole}
          onCreateIntervention={handleCreateIntervention}
          onCloseIntervention={handleCloseIntervention}
        />
      )}

      {activeTab === 'attention' && (
        <ExecutiveAttentionSection
          attentionQueue={overview.executiveAttentionQueue}
          onTakeAction={(item) => {
            setActiveTab('actions');
          }}
        />
      )}

      {activeTab === 'heatmap' && (
        <HeatmapSection heatmap={overview.heatmap} />
      )}

      {/* AI Advisor Modal */}
      {isAIModalOpen && (
        <AIPerformanceAdvisorModal
          brief={overview.aiBrief}
          onClose={() => setIsAIModalOpen(false)}
        />
      )}
    </div>
  );
};
