import React, { useState, useEffect, useMemo } from 'react';
import {
  AuthUser,
  CommercialExecutionOverview,
  CommercialExecutionPlan,
  ExecutionCommitment,
  ExecutionTask,
  ExecutionTaskStatus,
  ExecutionTaskType,
  ExecutionPriority,
  ExecutionSafetyClassification,
  CommitmentPacingStatus,
  ExecutionVarianceSignal,
  ExecutionCorrectiveAction,
  ExecutionEscalationItem,
} from '../../types';
import {
  Activity,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Play,
  Check,
  Plus,
  RefreshCw,
  TrendingUp,
  Target,
  Users,
  Building2,
  Radio,
  FileText,
  ShieldAlert,
  Sparkles,
  ArrowRight,
  Filter,
  BarChart3,
  Calendar,
  Layers,
  ChevronRight,
  Flame,
  Zap,
  PhoneCall,
  MessageSquare,
  Compass,
} from 'lucide-react';

interface CommercialExecutionModuleProps {
  currentUser: AuthUser;
}

type SubTab =
  | 'overview'
  | 'my-execution'
  | 'team-execution'
  | 'plan-vs-actual'
  | 'queue'
  | 'variances'
  | 'ai-brief';

export const CommercialExecutionModule: React.FC<CommercialExecutionModuleProps> = ({ currentUser }) => {
  const [activeSubTab, setActiveSubTab] = useState<SubTab>('overview');
  const [overview, setOverview] = useState<CommercialExecutionOverview | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Filters & State
  const [selectedRepFilter, setSelectedRepFilter] = useState<string>('ALL');
  const [selectedTaskStatusFilter, setSelectedTaskStatusFilter] = useState<string>('ALL');
  const [selectedTaskTypeFilter, setSelectedTaskTypeFilter] = useState<string>('ALL');

  // New Task Modal State
  const [isNewTaskModalOpen, setIsNewTaskModalOpen] = useState<boolean>(false);
  const [newTaskTitle, setNewTaskTitle] = useState<string>('');
  const [newTaskDesc, setNewTaskDesc] = useState<string>('');
  const [newTaskType, setNewTaskType] = useState<ExecutionTaskType>('CALL');
  const [newTaskPriority, setNewTaskPriority] = useState<ExecutionPriority>('NORMAL');
  const [newTaskImpactUGX, setNewTaskImpactUGX] = useState<number>(3000000);
  const [newTaskDueDate, setNewTaskDueDate] = useState<string>(
    new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0]
  );
  const [newTaskTargetEntity, setNewTaskTargetEntity] = useState<string>('');
  const [isSubmittingTask, setIsSubmittingTask] = useState<boolean>(false);

  // Status Transition State
  const [isTransitioningStatus, setIsTransitioningStatus] = useState<boolean>(false);

  const fetchOverview = async (showLoading = true) => {
    if (showLoading) setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/execution/overview');
      if (!res.ok) {
        throw new Error(`Failed to load execution overview (${res.status})`);
      }
      const json = await res.json();
      if (json.success && json.data) {
        setOverview(json.data);
      } else {
        throw new Error(json.message || 'Invalid server response');
      }
    } catch (err: any) {
      console.error('[CommercialExecutionModule] fetch error:', err);
      setError(err.message || 'Failed to connect to execution engine');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchOverview(false);
  };

  const handleTaskStatusToggle = async (task: ExecutionTask, newStatus: ExecutionTaskStatus) => {
    try {
      const res = await fetch(`/api/execution/tasks/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.message || 'Failed to update task');
      }
      // Re-fetch overview seamlessly
      fetchOverview(false);
    } catch (err: any) {
      alert(`Error updating task: ${err.message}`);
    }
  };

  const handlePlanStatusTransition = async (targetStatus: string) => {
    if (!overview?.activePlan) return;
    setIsTransitioningStatus(true);
    try {
      const res = await fetch(`/api/execution/plans/${overview.activePlan.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetStatus,
          approvalNotes: `Transitioned by ${currentUser.name} (${currentUser.role}) on ${new Date().toLocaleDateString()}`,
        }),
      });
      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.message || 'Failed to transition plan status');
      }
      fetchOverview(false);
    } catch (err: any) {
      alert(`Plan transition error: ${err.message}`);
    } finally {
      setIsTransitioningStatus(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim() || !overview?.activePlan) return;

    setIsSubmittingTask(true);
    try {
      const res = await fetch('/api/execution/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: overview.activePlan.id,
          ownerId: currentUser.id,
          ownerName: currentUser.name,
          title: newTaskTitle.trim(),
          description: newTaskDesc.trim(),
          taskType: newTaskType,
          priority: newTaskPriority,
          financialImpactUGX: newTaskImpactUGX,
          dueDate: new Date(newTaskDueDate).toISOString(),
          targetEntityName: newTaskTargetEntity.trim() || 'Direct Account',
          targetEntityType: 'ACCOUNT',
          safetyClassification: 'RECOMMENDATION',
        }),
      });
      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.message || 'Failed to create task');
      }
      setIsNewTaskModalOpen(false);
      setNewTaskTitle('');
      setNewTaskDesc('');
      setNewTaskTargetEntity('');
      fetchOverview(false);
    } catch (err: any) {
      alert(`Failed to create task: ${err.message}`);
    } finally {
      setIsSubmittingTask(false);
    }
  };

  // Helper colors
  const getPacingBadge = (status: CommitmentPacingStatus) => {
    switch (status) {
      case 'COMPLETED':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">Target Achieved</span>;
      case 'ON_TRACK':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-300">On Track (≥95%)</span>;
      case 'WATCH':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-300">Watch (80-94%)</span>;
      case 'BEHIND':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-orange-100 text-orange-800 border border-orange-300">Behind (60-79%)</span>;
      case 'CRITICAL':
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-300">Critical (&lt;60%)</span>;
    }
  };

  const getPriorityBadge = (p: ExecutionPriority) => {
    switch (p) {
      case 'URGENT':
        return <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-red-600 text-white uppercase tracking-wider">Urgent</span>;
      case 'HIGH':
        return <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-orange-100 text-orange-800 border border-orange-200">High</span>;
      case 'NORMAL':
        return <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-gray-100 text-gray-700">Normal</span>;
      case 'LOW':
        return <span className="px-2 py-0.5 rounded text-[11px] font-normal bg-gray-50 text-gray-500">Low</span>;
    }
  };

  const getSafetyBadge = (c: ExecutionSafetyClassification) => {
    switch (c) {
      case 'APPROVAL_REQUIRED':
        return <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-100 text-purple-800 border border-purple-200">Approval Required</span>;
      case 'SAFE_AUTOMATION':
        return <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">Safe Automation</span>;
      case 'RECOMMENDATION':
        return <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-blue-50 text-blue-700">Recommendation</span>;
      case 'INFORMATION_ONLY':
        return <span className="px-2 py-0.5 rounded text-[11px] font-normal bg-gray-100 text-gray-600">Info Only</span>;
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 max-w-7xl mx-auto flex flex-col items-center justify-center min-h-[500px]">
        <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin mb-4" />
        <p className="text-sm font-medium text-gray-600">Synchronizing Commercial Execution & Plan Pacing Engine...</p>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
          <AlertTriangle className="w-10 h-10 text-red-600 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-red-900 mb-1">Execution Engine Synchronization Error</h3>
          <p className="text-sm text-red-700 mb-4">{error || 'Unable to load commercial plan'}</p>
          <button
            onClick={() => fetchOverview(true)}
            className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition"
          >
            Retry Synchronization
          </button>
        </div>
      </div>
    );
  }

  const { activePlan, commitments, tasks, pacing, reconciliation, variances, correctiveActions, escalations, aiBrief, roleScopedSummary } = overview;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* 1. Header & Quick Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Commercial Execution & Plan Automation</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide bg-indigo-100 text-indigo-800 border border-indigo-200">
              Phase 18
            </span>
            {activePlan && (
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase ${
                activePlan.status === 'ACTIVE'
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : activePlan.status === 'APPROVED'
                  ? 'bg-blue-100 text-blue-800 border border-blue-300'
                  : 'bg-amber-100 text-amber-800 border border-amber-300'
              }`}>
                Plan: {activePlan.status}
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500 mt-1">
            Operational plan-to-revenue execution, quota pacing, rep task cadences, and automated corrective interventions for Boona FM 91.8.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            Sync Pacing
          </button>

          <button
            onClick={() => setIsNewTaskModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            New Execution Task
          </button>

          {/* Manager/Admin Plan Lifecycle Action */}
          {currentUser.role !== 'SALES_REP' && activePlan && (
            <div className="flex items-center gap-2">
              {activePlan.status === 'DRAFT' && (
                <button
                  onClick={() => handlePlanStatusTransition('SUBMITTED')}
                  disabled={isTransitioningStatus}
                  className="px-3.5 py-2 rounded-lg bg-amber-600 text-white text-xs font-medium hover:bg-amber-700 transition"
                >
                  Submit Plan
                </button>
              )}
              {activePlan.status === 'SUBMITTED' && (
                <button
                  onClick={() => handlePlanStatusTransition('APPROVED')}
                  disabled={isTransitioningStatus}
                  className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition"
                >
                  Approve Plan
                </button>
              )}
              {activePlan.status === 'APPROVED' && (
                <button
                  onClick={() => handlePlanStatusTransition('ACTIVE')}
                  disabled={isTransitioningStatus}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 transition"
                >
                  Activate Execution Sprint
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 2. Top Execution Pacing Metric Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Station Revenue Pacing */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Station Revenue Pacing</span>
            <Target className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-gray-900">
                {pacing.stationPacing.pacingPercent}%
              </span>
              <span className="text-xs font-medium text-gray-500">
                of target pace
              </span>
            </div>
            <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden mt-2.5">
              <div
                className={`h-full rounded-full ${
                  pacing.stationPacing.pacingPercent >= 95
                    ? 'bg-emerald-500'
                    : pacing.stationPacing.pacingPercent >= 80
                    ? 'bg-blue-500'
                    : 'bg-amber-500'
                }`}
                style={{ width: `${Math.min(100, pacing.stationPacing.pacingPercent)}%` }}
              />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs">
            <span className="text-gray-500">Target: UGX {(pacing.stationPacing.targetUGX / 1000000).toFixed(1)}M</span>
            {getPacingBadge(pacing.stationPacing.status)}
          </div>
        </div>

        {/* Metric 2: Realized vs Remaining */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Closed-Won Realized</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-emerald-700">
              UGX {(pacing.stationPacing.realizedUGX / 1000000).toFixed(1)}M
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Remaining Gap: UGX {Math.max(0, (pacing.stationPacing.targetUGX - pacing.stationPacing.realizedUGX) / 1000000).toFixed(1)}M
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
            <span>Attainment: {reconciliation.netAttainmentPercent}%</span>
            <span className="font-semibold text-emerald-600">Reconciled (0 UGX Diff)</span>
          </div>
        </div>

        {/* Metric 3: Run-Rate Velocity */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Run-Rate Velocity</span>
            <Zap className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-gray-900">
              UGX {(pacing.stationPacing.currentDailyRunRateUGX / 1000000).toFixed(2)}M
              <span className="text-xs font-normal text-gray-500 ml-1">/ day</span>
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Required: UGX {(pacing.stationPacing.requiredDailyRunRateUGX / 1000000).toFixed(2)}M / day
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
            <span>{pacing.stationPacing.daysElapsed}d Elapsed</span>
            <span>{pacing.stationPacing.daysRemaining}d Remaining</span>
          </div>
        </div>

        {/* Metric 4: Task Execution Cadence */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Task Completion</span>
            <CheckCircle2 className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-3">
            <div className="text-2xl font-extrabold text-gray-900">
              {activePlan?.completedTasksCount || 0} / {activePlan?.tasksCount || 0}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              {activePlan?.taskCompletionPercent || 0}% Execution tasks completed
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs">
            <span className="text-gray-500">Active Commitments: {commitments.length}</span>
            {variances.length > 0 ? (
              <span className="text-red-600 font-semibold">{variances.length} Variances</span>
            ) : (
              <span className="text-emerald-600 font-semibold">0 Variances</span>
            )}
          </div>
        </div>
      </div>

      {/* 3. SubTab Navigation */}
      <div className="border-b border-gray-200 bg-white px-4 rounded-xl shadow-sm">
        <nav className="flex space-x-6 overflow-x-auto py-2.5" aria-label="Tabs">
          {[
            { id: 'overview', label: 'Plan Overview', icon: Layers },
            { id: 'my-execution', label: 'My Execution', icon: Activity, count: roleScopedSummary.myPendingTasksCount },
            { id: 'team-execution', label: 'Team & Territories', icon: Users },
            { id: 'plan-vs-actual', label: 'Plan vs Actual', icon: BarChart3 },
            { id: 'queue', label: 'Execution Queue', icon: Clock, count: tasks.filter(t => t.status === 'PENDING' || t.status === 'IN_PROGRESS').length },
            { id: 'variances', label: 'Variance Center', icon: AlertTriangle, count: variances.length },
            { id: 'ai-brief', label: 'AI Execution Brief', icon: Sparkles },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id as SubTab)}
                className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-indigo-600' : 'text-gray-400'}`} />
                {tab.label}
                {tab.count !== undefined && tab.count > 0 && (
                  <span className={`px-1.5 py-0.5 text-[10px] rounded-full font-bold ${
                    isActive ? 'bg-indigo-600 text-white' : 'bg-gray-200 text-gray-700'
                  }`}>
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* 4. Tab Contents */}

      {/* TAB 1: PLAN OVERVIEW */}
      {activeSubTab === 'overview' && (
        <div className="space-y-6">
          {/* Critical Risk / Variance Alert if present */}
          {variances.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
              <div className="flex items-start gap-3.5">
                <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <h4 className="text-sm font-bold text-amber-900">
                    {variances.length} Active Execution Variances Detected
                  </h4>
                  <p className="text-xs text-amber-800 mt-1">
                    The execution engine detected pacing deficits or high-value overdue execution tasks. Check the Variance Center for recommended corrective actions.
                  </p>
                  <div className="mt-3 flex items-center gap-2 flex-wrap">
                    {variances.slice(0, 3).map((v) => (
                      <span key={v.id} className="px-2.5 py-1 rounded-lg text-xs font-medium bg-white text-amber-900 border border-amber-300 shadow-2xs">
                        {v.sourceEntity}: {v.varianceType.replace(/_/g, ' ')} (UGX {(v.financialImpactUGX / 1000000).toFixed(1)}M)
                      </span>
                    ))}
                    <button
                      onClick={() => setActiveSubTab('variances')}
                      className="text-xs font-bold text-indigo-700 hover:text-indigo-900 ml-1"
                    >
                      View All Variances &rarr;
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Core Commitments Breakdown Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Territory Commitments */}
            <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-indigo-600" />
                  <h3 className="text-sm font-bold text-gray-900">Territory Operational Commitments</h3>
                </div>
                <span className="text-xs text-gray-500 font-medium">Western Uganda Hub</span>
              </div>
              <div className="space-y-3.5">
                {commitments
                  .filter((c) => c.commitmentType === 'TERRITORY')
                  .slice(0, 5)
                  .map((c) => (
                    <div key={c.id} className="p-3.5 rounded-xl bg-gray-50 border border-gray-100 flex flex-col gap-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-gray-900">{c.entityName}</span>
                        {getPacingBadge(c.status)}
                      </div>
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <span>Target: UGX {(c.targetUGX / 1000000).toFixed(1)}M</span>
                        <span>Realized: UGX {(c.realizedUGX / 1000000).toFixed(1)}M ({c.progressPercent}%)</span>
                      </div>
                      <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-indigo-600 h-full rounded-full"
                          style={{ width: `${Math.min(100, c.progressPercent)}%` }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            {/* Product Execution Commitments */}
            <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Radio className="w-4 h-4 text-emerald-600" />
                  <h3 className="text-sm font-bold text-gray-900">Broadcast Product Execution Commitments</h3>
                </div>
                <span className="text-xs text-gray-500 font-medium">Commercial Inventory</span>
              </div>
              <div className="space-y-3.5">
                {commitments
                  .filter((c) => c.commitmentType === 'PRODUCT')
                  .slice(0, 5)
                  .map((c) => (
                    <div key={c.id} className="p-3.5 rounded-xl bg-gray-50 border border-gray-100 flex flex-col gap-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-gray-900">{c.entityName}</span>
                        {getPacingBadge(c.status)}
                      </div>
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <span>Target: UGX {(c.targetUGX / 1000000).toFixed(1)}M</span>
                        <span>Realized: UGX {(c.realizedUGX / 1000000).toFixed(1)}M ({c.progressPercent}%)</span>
                      </div>
                      <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-emerald-600 h-full rounded-full"
                          style={{ width: `${Math.min(100, c.progressPercent)}%` }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MY EXECUTION (Rep View) */}
      {activeSubTab === 'my-execution' && (
        <div className="space-y-6">
          {/* Rep Personal Target Strip */}
          <div className="bg-gradient-to-r from-indigo-900 to-indigo-800 text-white rounded-2xl p-6 shadow-md">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-indigo-200">
                  Assigned Quota Commitment
                </span>
                <h3 className="text-xl font-bold mt-1">{currentUser.name}</h3>
                <p className="text-xs text-indigo-200 mt-1">
                  Active monthly pacing against station commercial plan.
                </p>
              </div>
              <div className="flex items-center gap-6">
                <div>
                  <div className="text-xs text-indigo-200">Monthly Target</div>
                  <div className="text-lg font-bold">
                    UGX {(roleScopedSummary.myCommitmentTargetUGX / 1000000).toFixed(1)}M
                  </div>
                </div>
                <div>
                  <div className="text-xs text-indigo-200">Realized Closed-Won</div>
                  <div className="text-lg font-bold text-emerald-300">
                    UGX {(roleScopedSummary.myCommitmentRealizedUGX / 1000000).toFixed(1)}M
                  </div>
                </div>
                <div>
                  <div className="text-xs text-indigo-200">Pacing Status</div>
                  <div className="mt-1">{getPacingBadge(roleScopedSummary.myPacingStatus)}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Assigned Tasks List */}
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-gray-900">My Priority Execution Tasks</h3>
              <span className="text-xs text-gray-500 font-medium">
                {tasks.filter((t) => t.ownerId === currentUser.id).length} Assigned Tasks
              </span>
            </div>

            <div className="space-y-3">
              {tasks.filter((t) => t.ownerId === currentUser.id).length === 0 ? (
                <div className="text-center py-8 text-sm text-gray-500">
                  No execution tasks currently assigned. Click &quot;New Execution Task&quot; above to create one.
                </div>
              ) : (
                tasks
                  .filter((t) => t.ownerId === currentUser.id)
                  .map((task) => (
                    <div
                      key={task.id}
                      className={`p-4 rounded-xl border transition-all ${
                        task.status === 'COMPLETED'
                          ? 'bg-gray-50 border-gray-200 opacity-70'
                          : task.status === 'OVERDUE'
                          ? 'bg-red-50/50 border-red-200'
                          : 'bg-white border-gray-200 shadow-2xs'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                              {task.taskType.replace(/_/g, ' ')}
                            </span>
                            <span className="text-gray-300">&bull;</span>
                            <span className="text-sm font-semibold text-gray-900">{task.title}</span>
                            {getPriorityBadge(task.priority)}
                            {getSafetyBadge(task.safetyClassification)}
                          </div>
                          <p className="text-xs text-gray-600">{task.description}</p>
                          <div className="flex items-center gap-3 text-xs text-gray-500 pt-1">
                            <span>Account: <strong>{task.targetEntityName || 'Direct'}</strong></span>
                            <span>Due: <strong>{new Date(task.dueDate).toLocaleDateString()}</strong></span>
                            <span>Impact: <strong>UGX {(task.financialImpactUGX / 1000000).toFixed(1)}M</strong></span>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex items-center gap-2">
                          {task.status !== 'COMPLETED' ? (
                            <button
                              onClick={() => handleTaskStatusToggle(task, 'COMPLETED')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Complete
                            </button>
                          ) : (
                            <button
                              onClick={() => handleTaskStatusToggle(task, 'PENDING')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-100 transition"
                            >
                              Reopen
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: TEAM & TERRITORIES (Manager View) */}
      {activeSubTab === 'team-execution' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-gray-900">Sales Representative Performance & Quota Pacing</h3>
              <span className="text-xs text-gray-500">Commercial Team Leaderboard</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-600 uppercase tracking-wider border-y border-gray-200">
                  <tr>
                    <th className="py-3 px-4">Sales Representative</th>
                    <th className="py-3 px-4">Target Quota</th>
                    <th className="py-3 px-4">Realized Closed-Won</th>
                    <th className="py-3 px-4">Attainment %</th>
                    <th className="py-3 px-4">Pacing Status</th>
                    <th className="py-3 px-4">Required Daily Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {pacing.salespersonPacing.map((rep) => (
                    <tr key={rep.dimensionId} className="hover:bg-gray-50 transition">
                      <td className="py-3 px-4 font-semibold text-gray-900">{rep.dimensionName}</td>
                      <td className="py-3 px-4">UGX {(rep.targetUGX / 1000000).toFixed(1)}M</td>
                      <td className="py-3 px-4 font-semibold text-emerald-700">UGX {(rep.realizedUGX / 1000000).toFixed(1)}M</td>
                      <td className="py-3 px-4 font-bold">{rep.pacingPercent || ((rep.realizedUGX / (rep.targetUGX || 1)) * 100).toFixed(1)}%</td>
                      <td className="py-3 px-4">{getPacingBadge(rep.status)}</td>
                      <td className="py-3 px-4 text-gray-600">UGX {(rep.requiredDailyRunRateUGX / 1000).toFixed(0)}k/d</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PLAN VS ACTUAL RECONCILIATION */}
      {activeSubTab === 'plan-vs-actual' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Multi-Tier Plan vs Actual Reconciliation</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Reconciled against authoritative CRM Closed-Won revenue (0 UGX Discrepancy Invariant).
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
                Invariant Verified
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-600 uppercase tracking-wider border-y border-gray-200">
                  <tr>
                    <th className="py-3 px-4">Dimension</th>
                    <th className="py-3 px-4">Planned UGX</th>
                    <th className="py-3 px-4">Actual UGX</th>
                    <th className="py-3 px-4">Variance UGX</th>
                    <th className="py-3 px-4">Attainment %</th>
                    <th className="py-3 px-4">Reconciled Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {/* Station Aggregate Row */}
                  <tr className="bg-indigo-50/40 font-bold">
                    <td className="py-3.5 px-4 text-indigo-900">{reconciliation.breakdown.station.name}</td>
                    <td className="py-3.5 px-4">UGX {(reconciliation.breakdown.station.plannedUGX / 1000000).toFixed(1)}M</td>
                    <td className="py-3.5 px-4 text-emerald-700">UGX {(reconciliation.breakdown.station.actualUGX / 1000000).toFixed(1)}M</td>
                    <td className="py-3.5 px-4">
                      {reconciliation.breakdown.station.varianceUGX >= 0 ? '+' : ''}
                      UGX {(reconciliation.breakdown.station.varianceUGX / 1000000).toFixed(1)}M
                    </td>
                    <td className="py-3.5 px-4">{reconciliation.breakdown.station.pacingPercent}%</td>
                    <td className="py-3.5 px-4 text-emerald-600">Reconciled (Authoritative)</td>
                  </tr>

                  {/* Territories */}
                  {reconciliation.breakdown.territories.map((row) => (
                    <tr key={row.id} className="hover:bg-gray-50">
                      <td className="py-3 px-4 font-medium text-gray-900">{row.name}</td>
                      <td className="py-3 px-4">UGX {(row.plannedUGX / 1000000).toFixed(1)}M</td>
                      <td className="py-3 px-4 text-emerald-700 font-semibold">UGX {(row.actualUGX / 1000000).toFixed(1)}M</td>
                      <td className="py-3 px-4 text-gray-600">
                        {row.varianceUGX >= 0 ? '+' : ''}
                        UGX {(row.varianceUGX / 1000000).toFixed(1)}M
                      </td>
                      <td className="py-3 px-4 font-semibold">{row.pacingPercent}%</td>
                      <td className="py-3 px-4 text-emerald-600">Reconciled</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: EXECUTION QUEUE */}
      {activeSubTab === 'queue' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
              <h3 className="text-sm font-bold text-gray-900">Station-Wide Execution Queue</h3>

              {/* Filters */}
              <div className="flex items-center gap-3 flex-wrap">
                <select
                  value={selectedTaskStatusFilter}
                  onChange={(e) => setSelectedTaskStatusFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-medium text-gray-700"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING">Pending</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="OVERDUE">Overdue</option>
                </select>

                <select
                  value={selectedTaskTypeFilter}
                  onChange={(e) => setSelectedTaskTypeFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-medium text-gray-700"
                >
                  <option value="ALL">All Task Types</option>
                  <option value="CALL">Calls</option>
                  <option value="MEETING">Meetings</option>
                  <option value="PROPOSAL">Proposals</option>
                  <option value="SITE_VISIT">Site Visits</option>
                  <option value="RENEWAL">Renewals</option>
                </select>
              </div>
            </div>

            <div className="space-y-3">
              {tasks
                .filter(
                  (t) =>
                    (selectedTaskStatusFilter === 'ALL' || t.status === selectedTaskStatusFilter) &&
                    (selectedTaskTypeFilter === 'ALL' || t.taskType === selectedTaskTypeFilter)
                )
                .map((task) => (
                  <div
                    key={task.id}
                    className="p-4 rounded-xl border border-gray-200 bg-white hover:border-gray-300 shadow-2xs transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                          {task.taskType.replace(/_/g, ' ')}
                        </span>
                        <span className="text-gray-300">&bull;</span>
                        <span className="text-sm font-semibold text-gray-900">{task.title}</span>
                        {getPriorityBadge(task.priority)}
                        {getSafetyBadge(task.safetyClassification)}
                      </div>
                      <p className="text-xs text-gray-600">{task.description}</p>
                      <div className="flex items-center gap-3 text-xs text-gray-500 pt-1">
                        <span>Assigned Rep: <strong>{task.ownerName}</strong></span>
                        <span>Due: <strong>{new Date(task.dueDate).toLocaleDateString()}</strong></span>
                        <span>Financial Exposure: <strong>UGX {(task.financialImpactUGX / 1000000).toFixed(1)}M</strong></span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {task.status !== 'COMPLETED' ? (
                        <button
                          onClick={() => handleTaskStatusToggle(task, 'COMPLETED')}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
                        >
                          Complete
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Completed
                        </span>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: VARIANCE CENTER */}
      {activeSubTab === 'variances' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Variance Detection & Corrective Interventions</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Continuous rule monitoring across quota deficits, task backlogs, and territory pacing risks.
                </p>
              </div>
              <span className="text-xs font-semibold text-gray-500">{variances.length} Signals Detected</span>
            </div>

            <div className="space-y-4">
              {variances.map((v) => (
                <div
                  key={v.id}
                  className={`p-4 rounded-xl border ${
                    v.severity === 'CRITICAL'
                      ? 'bg-red-50/60 border-red-200'
                      : v.severity === 'HIGH'
                      ? 'bg-amber-50/60 border-amber-200'
                      : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          v.severity === 'CRITICAL' ? 'bg-red-600 text-white' : 'bg-amber-600 text-white'
                        }`}>
                          {v.severity}
                        </span>
                        <span className="text-xs font-bold text-gray-900">{v.sourceEntity}</span>
                        <span className="text-xs text-gray-500">({v.ruleId})</span>
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-100 text-indigo-800">
                          Linked: {v.linkedEngine}
                        </span>
                      </div>
                      <p className="text-xs text-gray-700 mt-1">{v.description}</p>
                      <div className="text-xs font-medium text-indigo-900 mt-2 bg-white/70 p-2.5 rounded-lg border border-indigo-100">
                        <strong>Recommended Intervention:</strong> {v.recommendedAction}
                      </div>
                    </div>
                    <div className="text-right sm:flex-shrink-0">
                      <div className="text-xs text-gray-500">Financial Exposure</div>
                      <div className="text-base font-extrabold text-red-700">
                        UGX {(v.financialImpactUGX / 1000000).toFixed(1)}M
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: AI EXECUTION BRIEF */}
      {activeSubTab === 'ai-brief' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-bold text-gray-900">AI Commercial Execution Advisor</h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
                  Advisory Only (Grounded)
                </span>
              </div>
            </div>

            {aiBrief && (
              <div className="space-y-5 mt-5">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">Executive Summary</h4>
                  <p className="text-sm text-gray-800 leading-relaxed bg-gray-50 p-4 rounded-xl border border-gray-200">
                    {aiBrief.executiveSummary}
                  </p>
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1.5">Execution Velocity & Run-Rate Assessment</h4>
                  <p className="text-sm text-gray-800 leading-relaxed bg-gray-50 p-4 rounded-xl border border-gray-200">
                    {aiBrief.executionVelocityAssessment}
                  </p>
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Priority Execution Directives</h4>
                  <div className="space-y-2.5">
                    {aiBrief.priorityExecutionDirectives.map((d, i) => (
                      <div key={i} className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-100 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-semibold text-gray-900">{d.directive}</span>
                          <div className="text-gray-500 mt-0.5">Target: {d.targetRepOrTerritory}</div>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-indigo-700">UGX {(d.impactUGX / 1000000).toFixed(1)}M</span>
                          <span className="block text-[10px] font-semibold text-red-600 uppercase">{d.urgency}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Epistemic Claims Grounding Strip */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Epistemic Claims & Grounding Evidence</h4>
                  <div className="space-y-2">
                    {aiBrief.claims.map((claim, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-gray-50 border border-gray-200 text-xs flex items-start gap-2.5">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          claim.type === 'FACT'
                            ? 'bg-emerald-100 text-emerald-800'
                            : claim.type === 'OBSERVATION'
                            ? 'bg-blue-100 text-blue-800'
                            : claim.type === 'INFERENCE'
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {claim.tag}
                        </span>
                        <div className="flex-1">
                          <p className="text-gray-800">{claim.statement}</p>
                          {claim.groundingEvidence && (
                            <span className="text-[11px] text-gray-500 mt-0.5 block">
                              Source: {claim.groundingEvidence}
                            </span>
                          )}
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

      {/* 5. Create Task Modal */}
      {isNewTaskModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-gray-200">
            <h3 className="text-base font-bold text-gray-900 mb-4">Create Commercial Execution Task</h3>
            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Task Title</label>
                <input
                  type="text"
                  required
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="e.g., Pitch Q3 Prime Sponsorship to Rukungiri Agro Co-op"
                  className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-xs focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Target Account / Organization</label>
                <input
                  type="text"
                  value={newTaskTargetEntity}
                  onChange={(e) => setNewTaskTargetEntity(e.target.value)}
                  placeholder="e.g., Rukungiri Farmers Co-operative"
                  className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-xs focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Task Type</label>
                  <select
                    value={newTaskType}
                    onChange={(e) => setNewTaskType(e.target.value as ExecutionTaskType)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs"
                  >
                    <option value="CALL">Phone Call</option>
                    <option value="MEETING">Pitch Meeting</option>
                    <option value="PROPOSAL">Proposal Submission</option>
                    <option value="SITE_VISIT">Site Visit</option>
                    <option value="RENEWAL">Renewal Negotiation</option>
                    <option value="PROSPECTING">Prospecting</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Priority</label>
                  <select
                    value={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.value as ExecutionPriority)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs"
                  >
                    <option value="URGENT">Urgent</option>
                    <option value="HIGH">High</option>
                    <option value="NORMAL">Normal</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    required
                    value={newTaskDueDate}
                    onChange={(e) => setNewTaskDueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Estimated Value (UGX)</label>
                  <input
                    type="number"
                    value={newTaskImpactUGX}
                    onChange={(e) => setNewTaskImpactUGX(Number(e.target.value))}
                    step={500000}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Description & Objective</label>
                <textarea
                  rows={3}
                  value={newTaskDesc}
                  onChange={(e) => setNewTaskDesc(e.target.value)}
                  placeholder="Outline key commercial talking points or requirements..."
                  className="w-full px-3.5 py-2 rounded-lg border border-gray-300 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setIsNewTaskModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingTask}
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition"
                >
                  {isSubmittingTask ? 'Creating...' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
