import React, { useState, useEffect } from 'react';
import {
  Experiment,
  ExperimentStatus,
  ExperimentDecision,
  ExperimentResultSummary,
  UserRole,
} from '../../types';
import {
  FlaskConical,
  Play,
  Pause,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Sparkles,
  Plus,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Clock,
  ShieldCheck,
  Users,
  Building2,
  RefreshCw,
  FileText,
  Target,
  BarChart3,
  Scale,
  Award,
  Layers,
  HelpCircle,
} from 'lucide-react';

interface ControlledExperimentationModuleProps {
  userRole: UserRole;
  currentUserId: string;
  currentUserName: string;
}

export const ControlledExperimentationModule: React.FC<ControlledExperimentationModuleProps> = ({
  userRole,
  currentUserId,
  currentUserName,
}) => {
  const [activeTab, setActiveTab] = useState<'ACTIVE' | 'PENDING' | 'COMPLETED' | 'DESIGNER'>('ACTIVE');
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedExperiment, setSelectedExperiment] = useState<Experiment | null>(null);
  const [experimentResult, setExperimentResult] = useState<ExperimentResultSummary | null>(null);
  const [resultLoading, setResultLoading] = useState<boolean>(false);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [showDecisionModal, setShowDecisionModal] = useState<boolean>(false);
  const [decisionType, setDecisionType] = useState<ExperimentDecision>('ADOPT');
  const [decisionRationale, setDecisionRationale] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // AI Designer State
  const [aiFocusArea, setAiFocusArea] = useState<string>('Response Time & Outreach Velocity');
  const [aiGenerating, setAiGenerating] = useState<boolean>(false);
  const [aiProposal, setAiProposal] = useState<any | null>(null);

  const isManagerOrAdmin = userRole === 'SALES_MANAGER' || userRole === 'ADMIN';

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const fetchExperiments = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('auth_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/experiments', { headers });
      if (res.ok) {
        const data = await res.json();
        setExperiments(data.experiments || []);
      } else {
        showToast('Failed to load experiments', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Error fetching experiments', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchExperimentDetails = async (exp: Experiment) => {
    setSelectedExperiment(exp);
    setResultLoading(true);
    try {
      const token = localStorage.getItem('auth_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`/api/experiments/${exp.id}/results`, { headers });
      if (res.ok) {
        const data = await res.json();
        setExperimentResult(data.results);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setResultLoading(false);
    }
  };

  useEffect(() => {
    fetchExperiments();
  }, []);

  const handleAction = async (action: 'submit-approval' | 'approve' | 'activate' | 'pause' | 'cancel' | 'complete', expId: string, rationale?: string) => {
    setActionLoading(true);
    try {
      const token = localStorage.getItem('auth_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`/api/experiments/${expId}/${action}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ rationale: rationale || `Performed ${action} operation.` }),
      });

      if (res.ok) {
        showToast(`Experiment action [${action.toUpperCase()}] completed successfully.`);
        await fetchExperiments();
        if (selectedExperiment && selectedExperiment.id === expId) {
          const updatedExp = experiments.find((e) => e.id === expId);
          if (updatedExp) setSelectedExperiment(updatedExp);
        }
      } else {
        const errData = await res.json();
        showToast(errData.message || `Failed to perform ${action}`, 'error');
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRecordDecision = async () => {
    if (!selectedExperiment) return;
    if (!decisionRationale) {
      showToast('Please provide a decision rationale.', 'error');
      return;
    }

    setActionLoading(true);
    try {
      const token = localStorage.getItem('auth_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`/api/experiments/${selectedExperiment.id}/decision`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ decision: decisionType, rationale: decisionRationale }),
      });

      if (res.ok) {
        showToast(`Management decision [${decisionType}] recorded successfully.`);
        setShowDecisionModal(false);
        setDecisionRationale('');
        await fetchExperiments();
      } else {
        const errData = await res.json();
        showToast(errData.message || 'Failed to record decision', 'error');
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleGenerateAIProposal = async () => {
    setAiGenerating(true);
    try {
      const token = localStorage.getItem('auth_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/experiments/ai-design', {
        method: 'POST',
        headers,
        body: JSON.stringify({ focusArea: aiFocusArea }),
      });

      if (res.ok) {
        const data = await res.json();
        setAiProposal(data.proposal);
        showToast('AI Experiment Hypothesis formulated successfully.');
      } else {
        showToast('Failed to generate AI proposal', 'error');
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setAiGenerating(false);
    }
  };

  const handleCreateFromAI = async () => {
    if (!aiProposal) return;
    setActionLoading(true);
    try {
      const token = localStorage.getItem('auth_token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/experiments', {
        method: 'POST',
        headers,
        body: JSON.stringify(aiProposal),
      });

      if (res.ok) {
        showToast('Experiment draft created from AI formulation.');
        setAiProposal(null);
        setActiveTab('PENDING');
        await fetchExperiments();
      } else {
        const errData = await res.json();
        showToast(errData.message || 'Failed to create experiment', 'error');
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const activeExperiments = experiments.filter((e) => e.status === 'ACTIVE' || e.status === 'PAUSED');
  const pendingExperiments = experiments.filter((e) => e.status === 'PENDING_APPROVAL' || e.status === 'DRAFT' || e.status === 'APPROVED');
  const completedExperiments = experiments.filter((e) => e.status === 'COMPLETED' || e.status === 'CANCELLED');

  return (
    <div id="controlled_experimentation_module" className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          id="experiment_toast"
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-lg shadow-lg text-sm font-medium flex items-center gap-2 border ${
            toastMessage.type === 'error'
              ? 'bg-red-50 text-red-800 border-red-200'
              : toastMessage.type === 'info'
              ? 'bg-blue-50 text-blue-800 border-blue-200'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
          }`}
        >
          {toastMessage.type === 'error' ? (
            <AlertTriangle className="w-4 h-4" />
          ) : (
            <CheckCircle2 className="w-4 h-4" />
          )}
          {toastMessage.text}
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Phase 8 • Controlled Optimization
            </span>
            <span className="text-xs text-slate-500 font-mono">Boona FM Sales Operations</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1 flex items-center gap-2">
            <FlaskConical className="w-7 h-7 text-indigo-600" />
            Controlled Sales Optimization & Experimentation
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Testable commercial hypotheses with deterministic subject assignment, sample-size guardrails, and human-approved state transitions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            id="btn_refresh_experiments"
            onClick={fetchExperiments}
            disabled={loading}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg flex items-center gap-2 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            id="btn_open_ai_designer"
            onClick={() => setActiveTab('DESIGNER')}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg flex items-center gap-2 shadow-xs transition"
          >
            <Sparkles className="w-4 h-4" />
            Formulate AI Experiment
          </button>
        </div>
      </div>

      {/* Status KPI Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>ACTIVE TRIALS</span>
            <Play className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{activeExperiments.length}</div>
          <div className="text-xs text-emerald-600 mt-1 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Live cohort measurement
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>PENDING REVIEW</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{pendingExperiments.length}</div>
          <div className="text-xs text-amber-600 mt-1">Awaiting management approval</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>COMPLETED & ADOPTED</span>
            <Award className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">
            {experiments.filter((e) => e.decision === 'ADOPT').length}
          </div>
          <div className="text-xs text-indigo-600 mt-1">Standardized in rate-card</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>TOTAL EXPERIMENTS</span>
            <Layers className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{experiments.length}</div>
          <div className="text-xs text-slate-500 mt-1">Proprietary knowledge base</div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="border-b border-slate-200 flex gap-6 text-sm font-medium">
        <button
          id="tab_active_experiments"
          onClick={() => setActiveTab('ACTIVE')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition ${
            activeTab === 'ACTIVE'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Play className="w-4 h-4" />
          Active Experiments ({activeExperiments.length})
        </button>

        <button
          id="tab_pending_approval"
          onClick={() => setActiveTab('PENDING')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition ${
            activeTab === 'PENDING'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Clock className="w-4 h-4" />
          Pending Approval & Drafts ({pendingExperiments.length})
        </button>

        <button
          id="tab_completed_knowledge_base"
          onClick={() => setActiveTab('COMPLETED')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition ${
            activeTab === 'COMPLETED'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Award className="w-4 h-4" />
          Completed & Decisions ({completedExperiments.length})
        </button>

        <button
          id="tab_ai_experiment_designer"
          onClick={() => setActiveTab('DESIGNER')}
          className={`pb-3 flex items-center gap-2 border-b-2 transition ${
            activeTab === 'DESIGNER'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          AI Hypothesis Designer
        </button>
      </div>

      {/* Main Tab Content */}
      {loading ? (
        <div className="p-12 text-center text-slate-500 bg-white rounded-xl border border-slate-200">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto text-indigo-600 mb-2" />
          Loading experimental data and statistical metrics...
        </div>
      ) : (
        <>
          {/* TAB 1: ACTIVE EXPERIMENTS */}
          {activeTab === 'ACTIVE' && (
            <div className="space-y-4">
              {activeExperiments.length === 0 ? (
                <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
                  <FlaskConical className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                  <h3 className="text-lg font-semibold text-slate-900">No Active Experiments</h3>
                  <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                    There are currently no active experiments running in the sales rotation. Review pending drafts or formulate a new hypothesis.
                  </p>
                  <button
                    onClick={() => setActiveTab('PENDING')}
                    className="mt-4 px-4 py-2 text-sm font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition"
                  >
                    View Pending Approval
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {activeExperiments.map((exp) => (
                    <div
                      key={exp.id}
                      id={`active_exp_card_${exp.id}`}
                      className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs hover:border-indigo-300 transition flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              exp.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {exp.status === 'ACTIVE' ? '● ACTIVE LIVE TRIAL' : '❚❚ PAUSED'}
                          </span>
                          <span className="text-xs text-slate-500 font-mono">
                            Type: {exp.experimentType.replace(/_/g, ' ')}
                          </span>
                        </div>

                        <h3 className="text-base font-bold text-slate-900 mt-2">{exp.name}</h3>
                        <p className="text-xs text-slate-600 mt-1 line-clamp-2">{exp.description}</p>

                        <div className="mt-4 p-3 bg-slate-50 rounded-lg border border-slate-100 text-xs space-y-1">
                          <div className="text-slate-700">
                            <span className="font-semibold text-slate-900">Hypothesis:</span> {exp.hypothesis}
                          </div>
                          <div className="text-slate-600 flex items-center justify-between pt-1">
                            <span>Primary Metric: <strong className="text-slate-900">{exp.primaryMetricLabel}</strong></span>
                            <span>Target: <strong className="text-indigo-600">{exp.targetValue}%</strong></span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
                          <div className="p-2 bg-slate-50 rounded border border-slate-100">
                            <div className="text-slate-400 text-[10px] uppercase font-bold">Control Cohort</div>
                            <div className="text-slate-700 mt-0.5 line-clamp-1">{exp.controlDefinition}</div>
                          </div>
                          <div className="p-2 bg-indigo-50/50 rounded border border-indigo-100">
                            <div className="text-indigo-600 text-[10px] uppercase font-bold">Treatment Cohort</div>
                            <div className="text-slate-700 mt-0.5 line-clamp-1">{exp.treatmentDefinition}</div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <button
                          id={`btn_inspect_exp_${exp.id}`}
                          onClick={() => fetchExperimentDetails(exp)}
                          className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                        >
                          <BarChart3 className="w-3.5 h-3.5" />
                          Inspect Results & Cohorts
                        </button>

                        {isManagerOrAdmin && (
                          <div className="flex items-center gap-1.5">
                            {exp.status === 'ACTIVE' ? (
                              <button
                                onClick={() => handleAction('pause', exp.id, 'Manager paused active trial')}
                                disabled={actionLoading}
                                className="px-2.5 py-1 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 rounded border border-amber-200 transition"
                              >
                                Pause
                              </button>
                            ) : (
                              <button
                                onClick={() => handleAction('activate', exp.id, 'Manager resumed trial')}
                                disabled={actionLoading}
                                className="px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded border border-emerald-200 transition"
                              >
                                Resume
                              </button>
                            )}
                            <button
                              onClick={() => handleAction('complete', exp.id, 'Cohort closed for decision')}
                              disabled={actionLoading}
                              className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition"
                            >
                              Complete
                            </button>
                            <button
                              onClick={() => handleAction('cancel', exp.id, 'Emergency cancellation by manager')}
                              disabled={actionLoading}
                              className="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded border border-red-200 transition"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PENDING APPROVAL & DRAFTS */}
          {activeTab === 'PENDING' && (
            <div className="space-y-4">
              {pendingExperiments.length === 0 ? (
                <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
                  <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
                  <h3 className="text-lg font-semibold text-slate-900">All Drafts Processed</h3>
                  <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                    There are no pending experiment proposals waiting for review. You can create a new hypothesis using the AI Designer.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {pendingExperiments.map((exp) => (
                    <div
                      key={exp.id}
                      id={`pending_exp_${exp.id}`}
                      className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 max-w-3xl">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              exp.status === 'APPROVED'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                : exp.status === 'PENDING_APPROVAL'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                            }`}
                          >
                            {exp.status}
                          </span>
                          <span className="text-xs text-slate-500">
                            Authored by {exp.ownerName} ({exp.ownerRole})
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900">{exp.name}</h3>
                        <p className="text-xs text-slate-600">{exp.hypothesis}</p>
                        <div className="text-xs text-slate-500 flex items-center gap-4 pt-1">
                          <span>Metric: <strong className="text-slate-800">{exp.primaryMetricLabel}</strong></span>
                          <span>Baseline: <strong className="text-slate-800">{exp.baselineValue}</strong></span>
                          <span>Target: <strong className="text-indigo-600">{exp.targetValue}</strong></span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => fetchExperimentDetails(exp)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
                        >
                          Inspect Details
                        </button>

                        {exp.status === 'DRAFT' && (
                          <button
                            onClick={() => handleAction('submit-approval', exp.id, 'Submitted for managerial review')}
                            disabled={actionLoading}
                            className="px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition"
                          >
                            Submit Review
                          </button>
                        )}

                        {isManagerOrAdmin && exp.status === 'PENDING_APPROVAL' && (
                          <button
                            id={`btn_approve_${exp.id}`}
                            onClick={() => handleAction('approve', exp.id, 'Manager approved methodology')}
                            disabled={actionLoading}
                            className="px-3.5 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve
                          </button>
                        )}

                        {isManagerOrAdmin && exp.status === 'APPROVED' && (
                          <button
                            id={`btn_activate_${exp.id}`}
                            onClick={() => handleAction('activate', exp.id, 'Manager activated live trial')}
                            disabled={actionLoading}
                            className="px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition flex items-center gap-1.5"
                          >
                            <Play className="w-3.5 h-3.5" />
                            Activate Trial
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: COMPLETED & DECISIONS */}
          {activeTab === 'COMPLETED' && (
            <div className="space-y-4">
              {completedExperiments.length === 0 ? (
                <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
                  <Award className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                  <h3 className="text-lg font-semibold text-slate-900">No Completed Experiments Yet</h3>
                  <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                    Once active trials finish their scheduled evaluation period, their results and recorded management decisions will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {completedExperiments.map((exp) => (
                    <div
                      key={exp.id}
                      id={`completed_exp_${exp.id}`}
                      className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                exp.decision === 'ADOPT'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : exp.decision === 'REJECT'
                                  ? 'bg-red-50 text-red-700 border border-red-200'
                                  : 'bg-slate-100 text-slate-700 border border-slate-200'
                              }`}
                            >
                              DECISION: {exp.decision || 'PENDING DECISION'}
                            </span>
                            <span className="text-xs text-slate-500">
                              Status: {exp.status}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-slate-900 mt-1">{exp.name}</h3>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => fetchExperimentDetails(exp)}
                            className="px-3 py-1.5 text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition"
                          >
                            Inspect Results & Data
                          </button>
                          {isManagerOrAdmin && !exp.decision && (
                            <button
                              onClick={() => {
                                setSelectedExperiment(exp);
                                setShowDecisionModal(true);
                              }}
                              className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition"
                            >
                              Record Decision
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-xs">
                        <div className="font-semibold text-slate-900">Recorded Decision Rationale:</div>
                        <p className="text-slate-700 mt-0.5">{exp.decisionRationale || 'No formal decision has been recorded yet by sales management.'}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: AI HYPOTHESIS DESIGNER */}
          {activeTab === 'DESIGNER' && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-indigo-600" />
                  AI Sales Experiment Formulation Advisor
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Synthesize historical bottlenecks from Phase 7 into testable, controlled commercial experiments with explicit primary metrics and denominator definitions.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Sales Bottleneck / Focus Area
                  </label>
                  <select
                    value={aiFocusArea}
                    onChange={(e) => setAiFocusArea(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-200 bg-slate-50 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="Response Time & Outreach Velocity">Response Time & Outreach Velocity (48-Hour SLA)</option>
                    <option value="Proposal Turnaround & Follow-Up Cadence">Proposal Turnaround & Follow-Up Cadence</option>
                    <option value="Regional Agribusiness Product Packaging">Regional Agribusiness Product Packaging</option>
                    <option value="In-Person Pitch Deck Standardization">In-Person Pitch Deck Standardization</option>
                    <option value="Opportunity Radar High-Value Prioritization">Opportunity Radar High-Value Prioritization</option>
                  </select>
                </div>

                <div className="md:col-span-2 flex items-end">
                  <button
                    id="btn_generate_ai_experiment"
                    onClick={handleGenerateAIProposal}
                    disabled={aiGenerating}
                    className="px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg flex items-center gap-2 shadow-xs transition"
                  >
                    <Sparkles className={`w-4 h-4 ${aiGenerating ? 'animate-spin' : ''}`} />
                    {aiGenerating ? 'Formulating Structured Experiment...' : 'Formulate Controlled Hypothesis'}
                  </button>
                </div>
              </div>

              {aiProposal && (
                <div className="mt-6 p-5 bg-indigo-50/40 rounded-xl border border-indigo-100 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800">
                      Formulated Proposal • Ready for Human Review
                    </span>
                    <span className="text-xs text-slate-500 font-mono">
                      Type: {aiProposal.experimentType}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-base font-bold text-slate-900">{aiProposal.name}</h4>
                    <p className="text-xs text-slate-600 mt-1">{aiProposal.description}</p>
                  </div>

                  <div className="p-3 bg-white rounded-lg border border-indigo-100 text-xs space-y-1.5">
                    <div>
                      <strong className="text-slate-900">Hypothesis:</strong>{' '}
                      <span className="text-slate-700">{aiProposal.hypothesis}</span>
                    </div>
                    <div>
                      <strong className="text-slate-900">Primary Metric:</strong>{' '}
                      <span className="text-slate-700">
                        {aiProposal.primaryMetricLabel} ({aiProposal.expectedDirection} from {aiProposal.baselineValue} to {aiProposal.targetValue})
                      </span>
                    </div>
                    <div>
                      <strong className="text-slate-900">Denominator:</strong>{' '}
                      <span className="text-slate-600">{aiProposal.primaryMetricDenominator}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 bg-white rounded-lg border border-slate-200">
                      <span className="font-bold text-slate-700 block mb-1">CONTROL GROUP:</span>
                      <p className="text-slate-600">{aiProposal.controlDefinition}</p>
                    </div>
                    <div className="p-3 bg-white rounded-lg border border-indigo-200">
                      <span className="font-bold text-indigo-700 block mb-1">TREATMENT GROUP:</span>
                      <p className="text-slate-600">{aiProposal.treatmentDefinition}</p>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-3">
                    <button
                      onClick={() => setAiProposal(null)}
                      className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-800"
                    >
                      Discard
                    </button>
                    <button
                      id="btn_create_from_ai_proposal"
                      onClick={handleCreateFromAI}
                      disabled={actionLoading}
                      className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg flex items-center gap-2 shadow-xs transition"
                    >
                      <Plus className="w-4 h-4" />
                      Save as Experiment Draft
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* MODAL: EXPERIMENT COMPARISON & STATISTICAL DETAILS */}
      {selectedExperiment && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-4xl w-full p-6 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {selectedExperiment.experimentType} • {selectedExperiment.status}
                </span>
                <h2 className="text-xl font-bold text-slate-900 mt-1">{selectedExperiment.name}</h2>
              </div>
              <button
                onClick={() => {
                  setSelectedExperiment(null);
                  setExperimentResult(null);
                }}
                className="text-slate-400 hover:text-slate-600 p-2"
              >
                ✕
              </button>
            </div>

            {resultLoading ? (
              <div className="p-8 text-center text-slate-500">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
                Calculating deterministic cohort distributions & financial integrity...
              </div>
            ) : experimentResult ? (
              <div className="space-y-6 text-xs">
                {/* Mathematical Lift Summary Banner */}
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-3 gap-4 text-center">
                  <div>
                    <div className="text-slate-400 font-bold uppercase text-[10px]">BASELINE STANDARD</div>
                    <div className="text-xl font-bold text-slate-700 mt-1">
                      {experimentResult.baseline.value}%
                    </div>
                    <div className="text-[10px] text-slate-500">{experimentResult.baseline.period}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 font-bold uppercase text-[10px]">CONTROL COHORT</div>
                    <div className="text-xl font-bold text-slate-900 mt-1">
                      {experimentResult.control.conversionRatePercent}%
                    </div>
                    <div className="text-[10px] text-slate-500">n = {experimentResult.control.sampleSize} subjects</div>
                  </div>
                  <div>
                    <div className="text-indigo-600 font-bold uppercase text-[10px]">TREATMENT COHORT</div>
                    <div className="text-xl font-bold text-indigo-600 mt-1">
                      {experimentResult.treatment.conversionRatePercent}%
                    </div>
                    <div className="text-[10px] text-indigo-600 font-semibold">
                      {experimentResult.comparison.relativeDifferencePercent > 0 ? '+' : ''}
                      {experimentResult.comparison.relativeDifferencePercent}% relative lift
                    </div>
                  </div>
                </div>

                {/* Statistical Classification Banner */}
                <div
                  className={`p-3 rounded-lg border flex items-center justify-between ${
                    experimentResult.statisticalClassification === 'SUFFICIENT'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : experimentResult.statisticalClassification === 'DIRECTIONAL_ONLY'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-slate-50 text-slate-800 border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Scale className="w-4 h-4" />
                    <span>
                      Statistical Confidence Status:{' '}
                      <strong>{experimentResult.statisticalClassification.replace(/_/g, ' ')}</strong>
                    </span>
                  </div>
                  <span className="font-mono text-[11px]">
                    Recommendation: [<strong>{experimentResult.deterministicRecommendation}</strong>]
                  </span>
                </div>

                {/* Detailed Cohort Comparison Grid */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-white rounded-xl border border-slate-200 space-y-2">
                    <div className="font-bold text-slate-800 text-sm">Control Cohort Metrics</div>
                    <div className="text-slate-600">Sample Size: <strong>{experimentResult.control.sampleSize}</strong></div>
                    <div className="text-slate-600">Conversions / Wins: <strong>{experimentResult.control.successes}</strong></div>
                    <div className="text-slate-600">
                      Closed Revenue: <strong>UGX {experimentResult.control.totalRevenueUGX.toLocaleString()}</strong>
                    </div>
                    <div className="text-slate-600">
                      Avg Deal Size: <strong>UGX {experimentResult.control.avgDealSizeUGX.toLocaleString()}</strong>
                    </div>
                  </div>

                  <div className="p-4 bg-indigo-50/30 rounded-xl border border-indigo-200 space-y-2">
                    <div className="font-bold text-indigo-900 text-sm">Treatment Cohort Metrics</div>
                    <div className="text-slate-700">Sample Size: <strong>{experimentResult.treatment.sampleSize}</strong></div>
                    <div className="text-slate-700">Conversions / Wins: <strong>{experimentResult.treatment.successes}</strong></div>
                    <div className="text-slate-700">
                      Closed Revenue: <strong>UGX {experimentResult.treatment.totalRevenueUGX.toLocaleString()}</strong>
                    </div>
                    <div className="text-slate-700">
                      Avg Deal Size: <strong>UGX {experimentResult.treatment.avgDealSizeUGX.toLocaleString()}</strong>
                    </div>
                  </div>
                </div>

                {/* Financial Reconciliation & Safety Safeguard */}
                <div className="p-3 bg-emerald-50/50 rounded-lg border border-emerald-200 text-slate-700 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Financial Ledger Integrity: 100% Reconciled (No duplicate attribution)</span>
                  </div>
                  <span className="font-semibold text-emerald-800">
                    Total Exp Revenue: UGX {experimentResult.financialIntegrity.totalExperimentRevenueUGX.toLocaleString()}
                  </span>
                </div>

                {/* Recommendation Rationale */}
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-slate-700">
                  <strong className="text-slate-900 block mb-1">Deterministic Advisory Rationale:</strong>
                  {experimentResult.recommendationRationale}
                </div>

                {/* Audit Trail Timeline */}
                <div className="border-t border-slate-100 pt-4">
                  <h4 className="font-bold text-slate-900 mb-2">Experiment Audit Trail Timeline</h4>
                  <div className="space-y-2 max-h-36 overflow-y-auto">
                    {selectedExperiment.auditTrail?.map((entry) => (
                      <div key={entry.id} className="p-2 bg-slate-50 rounded border border-slate-100 flex items-center justify-between text-[11px]">
                        <div>
                          <span className="font-semibold text-slate-900">[{entry.action}]</span> by {entry.actorName} ({entry.actorRole})
                          <p className="text-slate-600 text-[10px]">{entry.rationale}</p>
                        </div>
                        <span className="text-slate-400 text-[10px]">{new Date(entry.timestamp).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                onClick={() => {
                  setSelectedExperiment(null);
                  setExperimentResult(null);
                }}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: RECORD MANAGEMENT DECISION */}
      {showDecisionModal && selectedExperiment && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Record Commercial Management Decision</h3>
            <p className="text-xs text-slate-500">
              Record the final operational verdict for <strong>{selectedExperiment.name}</strong>. This becomes part of Boona FM's historical knowledge base.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Decision</label>
              <select
                value={decisionType}
                onChange={(e) => setDecisionType(e.target.value as ExperimentDecision)}
                className="w-full text-xs p-2.5 rounded-lg border border-slate-200 bg-slate-50 focus:ring-2 focus:ring-indigo-500"
              >
                <option value="ADOPT">ADOPT (Standardize into Rate-Card & Sales Playbook)</option>
                <option value="REJECT">REJECT (Dismiss Hypothesis & Maintain Baseline)</option>
                <option value="CONTINUE">CONTINUE (Extend Sample Window for Statistical Significance)</option>
                <option value="INCONCLUSIVE">INCONCLUSIVE (Data Inconclusive / Redesign Trial)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Decision Rationale</label>
              <textarea
                rows={3}
                value={decisionRationale}
                onChange={(e) => setDecisionRationale(e.target.value)}
                placeholder="Explain the commercial and statistical rationale..."
                className="w-full text-xs p-2.5 rounded-lg border border-slate-200 bg-slate-50 focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowDecisionModal(false)}
                className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={handleRecordDecision}
                disabled={actionLoading}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition"
              >
                Confirm Decision
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
