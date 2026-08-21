import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Sparkles,
  Search,
  Filter,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ThumbsUp,
  ThumbsDown,
  RefreshCw,
  Plus,
  ArrowRight,
  Target,
  FileCheck,
  Award,
  Layers,
  HelpCircle,
  ExternalLink,
  ChevronRight,
  TrendingUp,
  Tag,
  MapPin,
  Package,
  Building2,
  X,
  History,
  AlertOctagon,
  Check,
} from 'lucide-react';
import {
  KnowledgeItem,
  KnowledgeType,
  EpistemicClassification,
  KnowledgeStatus,
  KnowledgeValidationStatus,
  KnowledgeGapReport,
  InstitutionalKnowledgeStats,
  AIKnowledgeAssistantResponse,
  AuthUser,
} from '../../types';

interface KnowledgeModuleProps {
  currentUser: AuthUser;
}

export const KnowledgeModule: React.FC<KnowledgeModuleProps> = ({ currentUser }) => {
  const isManager = currentUser.role === 'SALES_MANAGER' || currentUser.role === 'ADMIN';

  // Sub-tabs
  const [activeSubTab, setActiveSubTab] = useState<'repository' | 'ai-assistant' | 'gaps' | 'analytics'>('repository');

  // Repository state
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [selectedEpistemic, setSelectedEpistemic] = useState<string>('ALL');
  const [selectedTerritory, setSelectedTerritory] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedItem, setSelectedItem] = useState<KnowledgeItem | null>(null);

  // Stats and Gaps state
  const [stats, setStats] = useState<InstitutionalKnowledgeStats | null>(null);
  const [gaps, setGaps] = useState<KnowledgeGapReport[]>([]);

  // AI Assistant state
  const [aiQuery, setAiQuery] = useState<string>('');
  const [aiTerritory, setAiTerritory] = useState<string>('');
  const [aiProduct, setAiProduct] = useState<string>('');
  const [aiBusinessType, setAiBusinessType] = useState<string>('');
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiResult, setAiResult] = useState<AIKnowledgeAssistantResponse | null>(null);

  // New item modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [createForm, setCreateForm] = useState<{
    title: string;
    summary: string;
    content: string;
    knowledgeType: KnowledgeType;
    epistemicClassification: EpistemicClassification;
    sourceType: 'EXPERIMENT' | 'CRM' | 'ACTIVITY' | 'OPPORTUNITY' | 'MANUAL';
    tags: string;
    relatedTerritories: string;
    relatedProducts: string;
    relatedBusinessTypes: string;
    confidence: number;
    openingHook?: string;
    coreValueProposition?: string;
    recommendedResponse?: string;
    callToAction?: string;
    objectionQuote?: string;
    recommendedResponses?: string;
    avoidResponses?: string;
  }>({
    title: '',
    summary: '',
    content: '',
    knowledgeType: 'SUCCESSFUL_PITCH',
    epistemicClassification: 'RECOMMENDATION',
    sourceType: 'CRM',
    tags: '',
    relatedTerritories: 'Mbarara, Bushenyi',
    relatedProducts: 'SPOT_CAMPAIGN',
    relatedBusinessTypes: 'Retail, FMCG',
    confidence: 85,
    openingHook: '',
    coreValueProposition: '',
    recommendedResponse: '',
    callToAction: '',
    objectionQuote: '',
    recommendedResponses: '',
    avoidResponses: '',
  });

  const [feedbackSubmitted, setFeedbackSubmitted] = useState<Record<string, boolean>>({});

  // Fetch repository data
  const fetchKnowledge = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.append('search', searchQuery);
      if (selectedType !== 'ALL') params.append('knowledgeType', selectedType);
      if (selectedEpistemic !== 'ALL') params.append('epistemicClassification', selectedEpistemic);
      if (selectedTerritory !== 'ALL') params.append('territory', selectedTerritory);
      if (selectedStatus !== 'ALL') params.append('status', selectedStatus);

      const res = await fetch(`/api/knowledge?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
      }
    } catch (err) {
      console.error('Failed to fetch knowledge items:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch stats and gaps
  const fetchStatsAndGaps = async () => {
    try {
      const [statsRes, gapsRes] = await Promise.all([
        fetch('/api/knowledge/stats'),
        fetch('/api/knowledge/gaps'),
      ]);
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData.stats);
      }
      if (gapsRes.ok) {
        const gapsData = await gapsRes.json();
        setGaps(gapsData.gaps || []);
      }
    } catch (err) {
      console.error('Failed to fetch stats/gaps:', err);
    }
  };

  useEffect(() => {
    fetchKnowledge();
  }, [searchQuery, selectedType, selectedEpistemic, selectedTerritory, selectedStatus]);

  useEffect(() => {
    fetchStatsAndGaps();
  }, []);

  // Handle AI Knowledge Query
  const handleRunAiQuery = async (queryText?: string) => {
    const q = queryText || aiQuery;
    if (!q.trim()) return;

    setAiLoading(true);
    try {
      const res = await fetch('/api/knowledge/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          contextTerritory: aiTerritory || undefined,
          contextProduct: aiProduct || undefined,
          contextBusinessType: aiBusinessType || undefined,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setAiResult(data.response);
      }
    } catch (err) {
      console.error('AI Knowledge query error:', err);
    } finally {
      setAiLoading(false);
    }
  };

  // Handle Feedback Submission
  const handleFeedback = async (itemId: string, type: 'HELPFUL' | 'NOT_HELPFUL' | 'OUTDATED' | 'INCORRECT') => {
    try {
      const res = await fetch(`/api/knowledge/${itemId}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
      });
      if (res.ok) {
        setFeedbackSubmitted((prev) => ({ ...prev, [itemId]: true }));
        fetchKnowledge();
      }
    } catch (err) {
      console.error('Feedback error:', err);
    }
  };

  // Manager Actions: Approve, Re-validate, Archive
  const handleApproveItem = async (itemId: string) => {
    try {
      const res = await fetch(`/api/knowledge/${itemId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approvalNote: 'Approved for commercial production deployment.' }),
      });
      if (res.ok) {
        fetchKnowledge();
        fetchStatsAndGaps();
        if (selectedItem?.id === itemId) {
          const updated = await res.json();
          setSelectedItem(updated.knowledgeItem);
        }
      }
    } catch (err) {
      console.error('Approval error:', err);
    }
  };

  const handleValidateItem = async (itemId: string) => {
    try {
      const res = await fetch(`/api/knowledge/${itemId}/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          validationStatus: 'CONFIRMED',
          validationReason: 'Re-validated against latest quarterly sales delivery and rate card benchmarks.',
        }),
      });
      if (res.ok) {
        fetchKnowledge();
        fetchStatsAndGaps();
        if (selectedItem?.id === itemId) {
          const updated = await res.json();
          setSelectedItem(updated.knowledgeItem);
        }
      }
    } catch (err) {
      console.error('Validation error:', err);
    }
  };

  const handleArchiveItem = async (itemId: string) => {
    if (!confirm('Are you sure you want to archive this knowledge item?')) return;
    try {
      const res = await fetch(`/api/knowledge/${itemId}/archive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archiveReason: 'Archived by sales manager.' }),
      });
      if (res.ok) {
        fetchKnowledge();
        fetchStatsAndGaps();
        if (selectedItem?.id === itemId) {
          const updated = await res.json();
          setSelectedItem(updated.knowledgeItem);
        }
      }
    } catch (err) {
      console.error('Archive error:', err);
    }
  };

  // Handle create submission
  const handleCreateKnowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: any = {
        title: createForm.title,
        summary: createForm.summary,
        content: createForm.content,
        knowledgeType: createForm.knowledgeType,
        epistemicClassification: createForm.epistemicClassification,
        sourceType: createForm.sourceType,
        confidence: Number(createForm.confidence),
        tags: createForm.tags.split(',').map((t) => t.trim()).filter(Boolean),
        relatedTerritories: createForm.relatedTerritories.split(',').map((t) => t.trim()).filter(Boolean),
        relatedProducts: createForm.relatedProducts.split(',').map((t) => t.trim()).filter(Boolean),
        relatedBusinessTypes: createForm.relatedBusinessTypes.split(',').map((t) => t.trim()).filter(Boolean),
      };

      if (createForm.knowledgeType === 'SUCCESSFUL_PITCH') {
        payload.pitchDetails = {
          openingHook: createForm.openingHook || '',
          coreValueProposition: createForm.coreValueProposition || '',
          recommendedResponse: createForm.recommendedResponse || '',
          callToAction: createForm.callToAction || '',
        };
      } else if (createForm.knowledgeType === 'OBJECTION_RESPONSE') {
        payload.objectionDetails = {
          objectionCategory: 'GENERAL_OBJECTION',
          objectionQuote: createForm.objectionQuote || '',
          recommendedResponses: createForm.recommendedResponses
            ? createForm.recommendedResponses.split('\n').filter(Boolean)
            : [],
          avoidResponses: createForm.avoidResponses
            ? createForm.avoidResponses.split('\n').filter(Boolean)
            : [],
        };
      }

      const res = await fetch('/api/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setIsCreateModalOpen(false);
        fetchKnowledge();
        fetchStatsAndGaps();
      }
    } catch (err) {
      console.error('Create error:', err);
    }
  };

  const getEpistemicBadge = (classification: EpistemicClassification) => {
    switch (classification) {
      case 'FACT':
        return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-100 text-emerald-800 border border-emerald-200">Fact (Confirmed)</span>;
      case 'OBSERVATION':
        return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800 border border-blue-200">Observation</span>;
      case 'RECOMMENDATION':
        return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-800 border border-purple-200">Recommendation</span>;
      case 'INFERENCE':
        return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200">Inference (Pattern)</span>;
      default:
        return null;
    }
  };

  const getStatusBadge = (status: KnowledgeStatus, isStale?: boolean) => {
    if (isStale || status === 'STALE') {
      return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-rose-100 text-rose-800 border border-rose-200"><AlertTriangle className="w-3 h-3 mr-1" /> Stale (Needs Validation)</span>;
    }
    switch (status) {
      case 'ACTIVE':
        return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200"><CheckCircle2 className="w-3 h-3 mr-1" /> Active</span>;
      case 'PENDING_REVIEW':
        return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200"><Clock className="w-3 h-3 mr-1" /> Pending Approval</span>;
      case 'DRAFT':
        return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">Draft</span>;
      case 'ARCHIVED':
        return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200">Archived</span>;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 bg-emerald-100 text-emerald-800 rounded-lg">
                <BookOpen className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-slate-900">Institutional Knowledge & Sales Intelligence</h1>
                  <span className="px-2 py-0.5 text-xs font-semibold bg-emerald-100 text-emerald-800 rounded-full border border-emerald-200">
                    Phase 9
                  </span>
                </div>
                <p className="text-sm text-slate-500 mt-0.5">
                  Evidence-grounded playbooks, verified objection responses, experiment learnings, and zero-hallucination sales advisory.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              Propose Playbook / Insight
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 mt-6 border-b border-slate-200">
          <button
            onClick={() => setActiveSubTab('repository')}
            className={`pb-3 px-3 text-sm font-medium border-b-2 transition-colors ${
              activeSubTab === 'repository'
                ? 'border-emerald-600 text-emerald-600 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <Layers className="w-4 h-4" />
              <span>Knowledge Repository ({items.length})</span>
            </div>
          </button>

          <button
            onClick={() => setActiveSubTab('ai-assistant')}
            className={`pb-3 px-3 text-sm font-medium border-b-2 transition-colors ${
              activeSubTab === 'ai-assistant'
                ? 'border-emerald-600 text-emerald-600 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-500" />
              <span>Grounded Sales Assistant</span>
            </div>
          </button>

          <button
            onClick={() => setActiveSubTab('gaps')}
            className={`pb-3 px-3 text-sm font-medium border-b-2 transition-colors ${
              activeSubTab === 'gaps'
                ? 'border-emerald-600 text-emerald-600 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span>Coverage Gaps ({gaps.length})</span>
            </div>
          </button>

          <button
            onClick={() => setActiveSubTab('analytics')}
            className={`pb-3 px-3 text-sm font-medium border-b-2 transition-colors ${
              activeSubTab === 'analytics'
                ? 'border-emerald-600 text-emerald-600 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-blue-500" />
              <span>Institutional Metrics</span>
            </div>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. REPOSITORY VIEW */}
      {/* ========================================================================= */}
      {activeSubTab === 'repository' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3 items-center justify-between">
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search playbooks, objections, keywords..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="ALL">All Knowledge Types</option>
                <option value="SUCCESSFUL_PITCH">Successful Pitches</option>
                <option value="OBJECTION_RESPONSE">Objection Responses</option>
                <option value="PROCESS_GUIDANCE">Process Guidance</option>
                <option value="PRODUCT_INSIGHT">Product Insights</option>
                <option value="COMPETITOR_INSIGHT">Competitor Insights</option>
                <option value="WIN_LOSS_PATTERN">Win/Loss Patterns</option>
                <option value="FAQ">FAQ & Commercial Rules</option>
              </select>

              <select
                value={selectedEpistemic}
                onChange={(e) => setSelectedEpistemic(e.target.value)}
                className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="ALL">All Epistemic Classes</option>
                <option value="FACT">Facts (Deterministic)</option>
                <option value="OBSERVATION">Observations</option>
                <option value="RECOMMENDATION">Recommendations</option>
                <option value="INFERENCE">Inferences</option>
              </select>

              <select
                value={selectedTerritory}
                onChange={(e) => setSelectedTerritory(e.target.value)}
                className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="ALL">All Territories</option>
                <option value="Mbarara">Mbarara</option>
                <option value="Bushenyi">Bushenyi</option>
                <option value="Sheema">Sheema</option>
                <option value="Rukungiri">Rukungiri</option>
                <option value="Kabale">Kabale</option>
                <option value="Kasese">Kasese</option>
                <option value="Ntungamo">Ntungamo</option>
              </select>

              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="PENDING_REVIEW">Pending Review</option>
                <option value="DRAFT">Drafts</option>
                <option value="STALE">Stale (Needs Review)</option>
              </select>
            </div>
          </div>

          {/* Knowledge Cards Grid */}
          {loading ? (
            <div className="py-12 text-center text-slate-500">Loading institutional knowledge repository...</div>
          ) : items.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
              <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-800">No knowledge items found</h3>
              <p className="text-sm text-slate-500 mt-1">Try broadening your search or filter parameters.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {items.map((item) => (
                <div
                  key={item.id}
                  onClick={() => setSelectedItem(item)}
                  className="bg-white rounded-xl border border-slate-200 hover:border-emerald-500/50 hover:shadow-md p-5 transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {getEpistemicBadge(item.epistemicClassification)}
                        {getStatusBadge(item.status, item.isStale)}
                      </div>
                      <div className="flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        <Award className="w-3 h-3 text-amber-500" />
                        <span>QS {item.qualityScore}</span>
                      </div>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 line-clamp-2 mt-1">{item.title}</h3>
                    <p className="text-sm text-slate-600 line-clamp-3 mt-2">{item.summary}</p>

                    {/* Quick details */}
                    {item.pitchDetails && (
                      <div className="mt-3 p-2.5 bg-slate-50 rounded-lg text-xs text-slate-700 border border-slate-100">
                        <span className="font-semibold text-emerald-800">Opening Hook: </span>
                        <span className="italic">"{item.pitchDetails.openingHook}"</span>
                      </div>
                    )}

                    {item.objectionDetails && (
                      <div className="mt-3 p-2.5 bg-slate-50 rounded-lg text-xs text-slate-700 border border-slate-100">
                        <span className="font-semibold text-purple-800">Response: </span>
                        <span>{item.objectionDetails.recommendedResponses[0]}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <div className="flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{item.confidence}% Confidence</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>v{item.version}</span>
                      <span>•</span>
                      <span>{item.sourceType}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. GROUNDED AI SALES ASSISTANT */}
      {/* ========================================================================= */}
      {activeSubTab === 'ai-assistant' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
                <Sparkles className="w-4 h-4" />
                <span>Grounded Knowledge Query</span>
              </div>
              <p className="text-xs text-slate-500">
                Ask any sales question. Answers are mathematically grounded in Boona FM verified empirical playbooks, objection logs, and closed experiments.
              </p>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Commercial Sales Question</label>
                <textarea
                  rows={4}
                  placeholder="e.g. How should I pitch agricultural sponsors during harvest season in Bushenyi?"
                  value={aiQuery}
                  onChange={(e) => setAiQuery(e.target.value)}
                  className="w-full p-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <span className="text-xs font-medium text-slate-600">Context Filters (Optional)</span>
                <div>
                  <input
                    type="text"
                    placeholder="Territory (e.g. Bushenyi)"
                    value={aiTerritory}
                    onChange={(e) => setAiTerritory(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <input
                    type="text"
                    placeholder="Product (e.g. PROGRAM_SPONSORSHIP)"
                    value={aiProduct}
                    onChange={(e) => setAiProduct(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <input
                    type="text"
                    placeholder="Business Type (e.g. Agribusiness)"
                    value={aiBusinessType}
                    onChange={(e) => setAiBusinessType(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <button
                onClick={() => handleRunAiQuery()}
                disabled={aiLoading || !aiQuery.trim()}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-sm font-medium rounded-lg shadow-sm transition-colors flex items-center justify-center gap-2"
              >
                {aiLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Retrieving Verified Grounding...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Query Institutional Knowledge</span>
                  </>
                )}
              </button>
            </div>

            {/* Quick Prompt Starters */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
              <span className="text-xs font-semibold text-slate-700 block mb-2">Verified Sample Prompts:</span>
              <div className="space-y-1.5">
                {[
                  'How should I pitch agricultural sponsors during harvest in Bushenyi?',
                  'Client says they only advertise on Facebook and WhatsApp',
                  'What is the standard Outside Broadcast procedure for hospital openings?',
                  'What are the lead follow-up SLA benchmarks for higher meeting conversion?',
                ].map((prompt, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setAiQuery(prompt);
                      handleRunAiQuery(prompt);
                    }}
                    className="w-full text-left p-2 rounded-lg text-xs text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 transition-colors border border-transparent hover:border-emerald-200"
                  >
                    "{prompt}"
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* AI Result Panel */}
          <div className="lg:col-span-2 space-y-4">
            {aiResult ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-emerald-100 text-emerald-800 rounded-md">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">Grounded Sales Advisory</h3>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                        <span className="text-emerald-700 font-medium">Non-Mutating Advisory</span>
                        <span>•</span>
                        <span>Confidence: {aiResult.confidenceScore}%</span>
                      </div>
                    </div>
                  </div>

                  {aiResult.insufficientEvidence ? (
                    <span className="px-2.5 py-1 text-xs font-semibold bg-amber-100 text-amber-800 rounded-full border border-amber-200 flex items-center gap-1">
                      <AlertOctagon className="w-3.5 h-3.5" /> Insufficient Evidence
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 text-xs font-semibold bg-emerald-100 text-emerald-800 rounded-full border border-emerald-200 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Grounded in Verified Intel
                    </span>
                  )}
                </div>

                {/* Main Content */}
                <div className="prose prose-sm max-w-none text-slate-800 whitespace-pre-line leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100 font-sans">
                  {aiResult.answer}
                </div>

                {/* Evidence & Provenance */}
                {aiResult.evidence && aiResult.evidence.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Empirical Evidence & Data Points:</h4>
                    <div className="space-y-1.5">
                      {aiResult.evidence.map((ev, i) => (
                        <div key={i} className="flex items-start gap-2 text-xs text-slate-700 bg-white p-2.5 rounded-lg border border-slate-200">
                          <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{ev}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Sources & Citations */}
                {aiResult.sources && aiResult.sources.length > 0 && (
                  <div className="space-y-2 pt-4 border-t border-slate-100">
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Verified Repository Sources:</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {aiResult.sources.map((src, i) => (
                        <div key={i} className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1">
                          <div className="font-semibold text-slate-900">{src.title}</div>
                          <div className="text-slate-500 flex items-center gap-2">
                            <span>{src.epistemicClassification}</span>
                            <span>•</span>
                            <span>{src.sourceType}</span>
                            <span>•</span>
                            <span>{src.confidence}% Conf.</span>
                          </div>
                          {src.provenance && (
                            <div className="text-slate-600 italic text-[11px] pt-1 border-t border-slate-200">
                              {src.provenance}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Limitations */}
                {aiResult.limitations && (
                  <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <div>
                      <span className="font-semibold">Caveats & Limitations: </span>
                      <span>{aiResult.limitations}</span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 p-12 text-center space-y-3">
                <Sparkles className="w-12 h-12 text-slate-300 mx-auto" />
                <h3 className="text-base font-semibold text-slate-800">AI Knowledge Assistant Ready</h3>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Submit a query from the left panel to receive instant, citation-grounded guidance from Western Uganda institutional sales logs.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. COVERAGE GAPS VIEW */}
      {/* ========================================================================= */}
      {activeSubTab === 'gaps' && (
        <div className="space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-800">
              <span className="font-semibold">Institutional Coverage Gaps Analysis: </span>
              These territories, products, or business verticals lack confirmed institutional playbooks or objection scripts. Documenting successful pitches in these areas improves team-wide conversion and AI accuracy.
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {gaps.map((gap) => (
              <div key={gap.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {gap.gapType}
                  </span>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded ${
                      gap.severity === 'HIGH'
                        ? 'bg-rose-100 text-rose-800 border border-rose-200'
                        : 'bg-amber-100 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {gap.severity} PRIORITY
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900">{gap.targetEntity}</h3>
                  <p className="text-xs text-slate-600 mt-1">{gap.description}</p>
                </div>

                <div className="p-2.5 bg-slate-50 rounded-lg text-xs text-slate-700 border border-slate-100">
                  <span className="font-semibold text-emerald-800">Action: </span>
                  <span>{gap.recommendedAction}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. INSTITUTIONAL METRICS VIEW */}
      {/* ========================================================================= */}
      {activeSubTab === 'analytics' && stats && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <span className="text-xs font-medium text-slate-500">Total Knowledge Items</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">{stats.totalItems}</div>
              <span className="text-xs text-emerald-600 mt-1 block font-medium">{stats.activeCount} Active</span>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <span className="text-xs font-medium text-slate-500">Average Quality Score</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">{stats.avgQualityScore}/100</div>
              <span className="text-xs text-slate-500 mt-1 block">Deterministic quality gauge</span>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <span className="text-xs font-medium text-slate-500">Confirmed Facts</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">{stats.byEpistemicClassification.FACT || 0}</div>
              <span className="text-xs text-slate-500 mt-1 block">{stats.byEpistemicClassification.RECOMMENDATION || 0} Recommendations</span>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <span className="text-xs font-medium text-slate-500">Identified Gaps</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">{gaps.length}</div>
              <span className="text-xs text-amber-600 mt-1 block font-medium">Coverage expansion targets</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-3">Top Covered Territories</h3>
              <div className="space-y-2">
                {stats.topTerritories.map((t, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                    <span className="font-medium text-slate-700">{t.name}</span>
                    <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 rounded font-semibold">{t.count} playbooks</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-3">Top Covered Products</h3>
              <div className="space-y-2">
                {stats.topProducts.map((p, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                    <span className="font-medium text-slate-700">{p.name}</span>
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-800 rounded font-semibold">{p.count} playbooks</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DETAIL MODAL */}
      {/* ========================================================================= */}
      {selectedItem && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200 shadow-2xl p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  {getEpistemicBadge(selectedItem.epistemicClassification)}
                  {getStatusBadge(selectedItem.status, selectedItem.isStale)}
                  <span className="text-xs font-semibold px-2 py-0.5 bg-slate-100 rounded-full text-slate-700">
                    QS {selectedItem.qualityScore}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900">{selectedItem.title}</h2>
              </div>
              <button
                onClick={() => setSelectedItem(null)}
                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-sm text-slate-700">
              {selectedItem.summary}
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Playbook Strategy & Content</h4>
              <div className="p-3.5 bg-white rounded-xl border border-slate-200 text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                {selectedItem.content}
              </div>
            </div>

            {selectedItem.pitchDetails && (
              <div className="space-y-2 bg-emerald-50/50 p-4 rounded-xl border border-emerald-100 text-xs">
                <h4 className="font-bold text-emerald-900">Pitch Framework</h4>
                <div className="space-y-1.5">
                  <div><span className="font-semibold text-slate-900">Opening Hook: </span>"{selectedItem.pitchDetails.openingHook}"</div>
                  <div><span className="font-semibold text-slate-900">Value Proposition: </span>{selectedItem.pitchDetails.coreValueProposition}</div>
                  <div><span className="font-semibold text-slate-900">Proof Point: </span>{selectedItem.pitchDetails.proofPoint}</div>
                  {selectedItem.pitchDetails.recommendedResponse && (
                    <div><span className="font-semibold text-slate-900">Handling Objection: </span>"{selectedItem.pitchDetails.recommendedResponse}"</div>
                  )}
                  <div><span className="font-semibold text-slate-900">Call to Action: </span>{selectedItem.pitchDetails.callToAction}</div>
                </div>
              </div>
            )}

            {selectedItem.objectionDetails && (
              <div className="space-y-2 bg-purple-50/50 p-4 rounded-xl border border-purple-100 text-xs">
                <h4 className="font-bold text-purple-900">Objection Response Playbook</h4>
                <div className="space-y-1.5">
                  <div><span className="font-semibold text-slate-900">Client Objection: </span>"{selectedItem.objectionDetails.objectionQuote}"</div>
                  <div className="font-semibold text-slate-900 mt-2">Recommended Responses:</div>
                  <ul className="list-disc pl-4 space-y-1">
                    {selectedItem.objectionDetails.recommendedResponses.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Evidence & Provenance */}
            {selectedItem.evidence?.dataPoints && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Evidence Points:</h4>
                <div className="space-y-1">
                  {selectedItem.evidence.dataPoints.map((dp, i) => (
                    <div key={i} className="text-xs text-slate-700 flex items-start gap-1.5">
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{dp}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Feedback & Actions */}
            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 font-medium">Was this helpful?</span>
                <button
                  onClick={() => handleFeedback(selectedItem.id, 'HELPFUL')}
                  className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 rounded-lg flex items-center gap-1 transition-colors"
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  <span>({selectedItem.feedbackSummary.helpfulCount})</span>
                </button>
                <button
                  onClick={() => handleFeedback(selectedItem.id, 'OUTDATED')}
                  className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-amber-50 hover:text-amber-700 rounded-lg flex items-center gap-1 transition-colors"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Outdated</span>
                </button>
              </div>

              {isManager && (
                <div className="flex items-center gap-2">
                  {selectedItem.status === 'PENDING_REVIEW' && (
                    <button
                      onClick={() => handleApproveItem(selectedItem.id)}
                      className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
                    >
                      Approve for Team
                    </button>
                  )}
                  <button
                    onClick={() => handleValidateItem(selectedItem.id)}
                    className="px-3 py-1.5 text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors"
                  >
                    Re-Validate TTL
                  </button>
                  <button
                    onClick={() => handleArchiveItem(selectedItem.id)}
                    className="px-3 py-1.5 text-xs font-semibold bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-700 rounded-lg transition-colors"
                  >
                    Archive
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* CREATE / PROPOSE KNOWLEDGE MODAL */}
      {/* ========================================================================= */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Propose New Sales Playbook or Insight</h2>
              <button onClick={() => setIsCreateModalOpen(false)} className="p-1 hover:bg-slate-100 rounded text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateKnowledge} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mbarara Healthcare Clinic Sponsorship Pitch"
                  value={createForm.title}
                  onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Knowledge Type</label>
                  <select
                    value={createForm.knowledgeType}
                    onChange={(e) => setCreateForm({ ...createForm, knowledgeType: e.target.value as KnowledgeType })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="SUCCESSFUL_PITCH">Successful Pitch</option>
                    <option value="OBJECTION_RESPONSE">Objection Response</option>
                    <option value="PROCESS_GUIDANCE">Process Guidance</option>
                    <option value="PRODUCT_INSIGHT">Product Insight</option>
                    <option value="WIN_LOSS_PATTERN">Win/Loss Pattern</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Epistemic Class</label>
                  <select
                    value={createForm.epistemicClassification}
                    onChange={(e) => setCreateForm({ ...createForm, epistemicClassification: e.target.value as EpistemicClassification })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="RECOMMENDATION">Recommendation</option>
                    <option value="OBSERVATION">Observation</option>
                    <option value="FACT">Fact</option>
                    <option value="INFERENCE">Inference</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Summary (1-2 sentences)</label>
                <input
                  type="text"
                  required
                  placeholder="High-level commercial takeaway..."
                  value={createForm.summary}
                  onChange={(e) => setCreateForm({ ...createForm, summary: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Detailed Content / Execution Strategy</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Step-by-step strategy, pricing notes, delivery recommendations..."
                  value={createForm.content}
                  onChange={(e) => setCreateForm({ ...createForm, content: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Territories (comma-separated)</label>
                  <input
                    type="text"
                    value={createForm.relatedTerritories}
                    onChange={(e) => setCreateForm({ ...createForm, relatedTerritories: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Products (comma-separated)</label>
                  <input
                    type="text"
                    value={createForm.relatedProducts}
                    onChange={(e) => setCreateForm({ ...createForm, relatedProducts: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
                >
                  Submit for Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
