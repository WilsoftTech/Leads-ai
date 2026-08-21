import React, { useState, useEffect } from 'react';
import { 
  X, 
  Sparkles, 
  MapPin, 
  Phone, 
  Mail, 
  Globe, 
  Edit3, 
  CheckCircle, 
  ShieldCheck, 
  FileText, 
  Flame,
  Calendar,
  MessageSquare,
  DollarSign,
  RotateCw,
  Clock,
  History,
  AlertTriangle,
  ChevronRight,
  ShieldAlert,
  SlidersHorizontal,
  ThermometerSun,
  Snowflake,
  Activity as ActivityIcon,
  Plus,
  Trophy,
  XCircle,
  Radio,
  Send
} from 'lucide-react';
import { 
  Lead, 
  PipelineStage, 
  UserRole, 
  ScoreHistoryEntry, 
  UnifiedTimelineEvent, 
  ActivityType, 
  Activity, 
  Opportunity, 
  StandardLossReason, 
  ProductServiceType 
} from '../../types';
import { getTemperatureFromScore, calculateDeterministicScore } from '../../utils/scoringEngine';
import { 
  STANDARD_LOSS_REASONS, 
  STANDARD_PRODUCT_SERVICES, 
  STAGE_PROBABILITIES, 
  formatUGX 
} from '../../utils/salesIntelligenceEngine';
import { AIResearchBriefView } from '../ai/AIResearchBriefView';

interface LeadDrawerProps {
  lead: Lead | null;
  currentUserRole?: UserRole;
  currentUserName?: string;
  currentUserId?: string;
  onClose: () => void;
  onUpdateLead: (updated: Lead) => void;
  onOpenAIStudio: (lead: Lead) => void;
  onOpenProposalStudio: (lead: Lead) => void;
  onRecalculateScore?: (leadId: string) => Promise<void>;
  onManualOverrideScore?: (leadId: string, score: number, reason: string) => Promise<void>;
  onLogActivity?: (leadId: string, activityData: any) => Promise<void>;
  onCreateOpportunity?: (oppData: any) => Promise<void>;
}

export const LeadDrawer: React.FC<LeadDrawerProps> = ({
  lead,
  currentUserRole = 'SALES_REP',
  currentUserName = 'Willis K.',
  currentUserId = 'demo_user_rep_1',
  onClose,
  onUpdateLead,
  onOpenAIStudio,
  onOpenProposalStudio,
  onRecalculateScore,
  onManualOverrideScore,
  onLogActivity,
  onCreateOpportunity,
}) => {
  if (!lead) return null;

  const [activeTab, setActiveTab] = useState<'overview' | 'research' | 'timeline' | 'scoring' | 'history'>('overview');
  const [isEditingScore, setIsEditingScore] = useState(false);
  const [overrideScore, setOverrideScore] = useState(lead.manualOverrideScore ?? lead.score.totalScore);
  const [overrideReason, setOverrideReason] = useState(lead.manualOverrideReason || '');
  const [overrideError, setOverrideError] = useState<string | null>(null);

  const [isEditingStage, setIsEditingStage] = useState(false);
  const [currentStage, setCurrentStage] = useState<PipelineStage>(lead.pipelineStage);
  const [lossReason, setLossReason] = useState<StandardLossReason | string>(lead.lossReason || 'PRICE_TOO_HIGH');
  const [isRecalculating, setIsRecalculating] = useState(false);

  // Timeline & Activity state
  const [timelineEvents, setTimelineEvents] = useState<UnifiedTimelineEvent[]>([]);
  const [isLoadingTimeline, setIsLoadingTimeline] = useState(false);
  const [isLogActivityModalOpen, setIsLogActivityModalOpen] = useState(false);
  const [activityType, setActivityType] = useState<ActivityType>('PHONE_CALL');
  const [activitySubject, setActivitySubject] = useState('');
  const [activityOutcome, setActivityOutcome] = useState('Meeting Scheduled');
  const [activityNotes, setActivityNotes] = useState('');

  // Commercial Opportunity creation modal
  const [isNewOppModalOpen, setIsNewOppModalOpen] = useState(false);
  const [newOppTitle, setNewOppTitle] = useState(`${lead.industry || 'Radio'} Campaign - ${lead.companyName}`);
  const [newOppAmount, setNewOppAmount] = useState<number>(lead.estimatedOpportunityUGX || 3500000);
  const [newOppProduct, setNewOppProduct] = useState<ProductServiceType>('SPOT_CAMPAIGN');
  const [newOppStage, setNewOppStage] = useState<PipelineStage>(lead.pipelineStage || 'QUALIFIED');

  const isManagerOrAdmin = currentUserRole === 'SALES_MANAGER' || currentUserRole === 'ADMIN';

  // Fetch timeline on lead change or tab change
  useEffect(() => {
    if (lead?.id) {
      fetchTimeline();
    }
  }, [lead?.id, activeTab]);

  const fetchTimeline = async () => {
    if (!lead?.id) return;
    setIsLoadingTimeline(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}/timeline`);
      if (res.ok) {
        const data = await res.json();
        if (data.timeline) {
          setTimelineEvents(data.timeline);
          return;
        }
      }
    } catch {
      // ignore
    }

    // Fallback: Synthesize local timeline
    const events: UnifiedTimelineEvent[] = [];
    if (lead.scoreHistory && lead.scoreHistory.length > 0) {
      lead.scoreHistory.forEach((hist) => {
        const isOverride = hist.calculationSource === 'MANUAL_OVERRIDE';
        events.push({
          id: `t_hist_${hist.id}`,
          leadId: lead.id,
          category: isOverride ? 'HUMAN_ACTION' : 'SYSTEM_EVENT',
          type: isOverride ? 'SCORE_MANUAL_OVERRIDE' : 'QUALIFICATION_SCORED',
          title: isOverride ? `Manual Override: ${hist.newScore}/100` : `Deterministic Qualification: ${hist.newScore}/100`,
          description: isOverride ? `Override by ${hist.calculatedBy}: ${hist.evidence.join('; ')}` : `Evaluated for Western Uganda broadcast relevance.`,
          performedBy: hist.calculatedBy,
          timestamp: hist.createdAt,
        });
      });
    }

    events.push({
      id: `t_init_${lead.id}`,
      leadId: lead.id,
      category: 'COMMERCIAL_EVENT',
      type: 'LEAD_DISCOVERED',
      title: `Lead Discovered: ${lead.companyName}`,
      description: `Prospect ingested into sales queue with estimated potential ${formatUGX(lead.estimatedOpportunityUGX)}.`,
      performedBy: lead.assignedSalesperson || 'Deterministic Engine',
      timestamp: lead.createdAt,
    });

    setTimelineEvents(events);
    setIsLoadingTimeline(false);
  };

  const handleSaveScoreOverride = async () => {
    if (!isManagerOrAdmin) {
      setOverrideError('Only SALES_MANAGER or ADMIN may override lead scores.');
      return;
    }

    if (!overrideReason.trim() || overrideReason.trim().length < 3) {
      setOverrideError('Detailed reason is required to justify manual override.');
      return;
    }

    if (overrideScore < 0 || overrideScore > 100 || isNaN(overrideScore)) {
      setOverrideError('Score must be between 0 and 100.');
      return;
    }

    try {
      if (onManualOverrideScore) {
        await onManualOverrideScore(lead.id, Number(overrideScore), overrideReason.trim());
      } else {
        const historyEntry: ScoreHistoryEntry = {
          id: `hist_${lead.id}_${Date.now()}`,
          leadId: lead.id,
          previousScore: lead.score.totalScore,
          newScore: Number(overrideScore),
          breakdown: { ...lead.score, totalScore: Number(overrideScore), isManualOverride: true, manualOverrideReason: overrideReason },
          evidence: [...lead.score.evidence, `Manual override by ${currentUserName}: ${overrideReason}`],
          calculatedBy: currentUserName,
          calculationSource: 'MANUAL_OVERRIDE',
          createdAt: new Date().toISOString(),
        };

        const newScore = {
          ...lead.score,
          totalScore: Number(overrideScore),
          isManualOverride: true,
          manualOverrideReason: overrideReason,
          calculatedAt: new Date().toISOString()
        };

        onUpdateLead({
          ...lead,
          score: newScore,
          manualOverrideScore: Number(overrideScore),
          manualOverrideReason: overrideReason,
          temperature: getTemperatureFromScore(Number(overrideScore)),
          scoreHistory: [...(lead.scoreHistory || []), historyEntry],
          updatedAt: new Date().toISOString()
        });
      }
      setIsEditingScore(false);
      setOverrideError(null);
      fetchTimeline();
    } catch (err: any) {
      setOverrideError(err.message || 'Failed to apply override');
    }
  };

  const handleRecalculate = async () => {
    setIsRecalculating(true);
    try {
      if (onRecalculateScore) {
        await onRecalculateScore(lead.id);
      } else {
        const newBreakdown = calculateDeterministicScore({
          companyName: lead.companyName,
          industry: lead.industry,
          location: lead.location,
          district: lead.district,
          phone: lead.phone,
          notes: lead.notes,
          website: lead.website || undefined,
          contactsCount: lead.contacts.length,
          advertisingTrigger: lead.advertisingTrigger,
          advertisingObjective: lead.advertisingObjective,
        });

        const historyEntry: ScoreHistoryEntry = {
          id: `hist_${lead.id}_${Date.now()}`,
          leadId: lead.id,
          previousScore: lead.score.totalScore,
          newScore: newBreakdown.totalScore,
          breakdown: newBreakdown,
          evidence: newBreakdown.evidence,
          calculatedBy: 'Deterministic Engine',
          calculationSource: 'SYSTEM_ENGINE',
          createdAt: new Date().toISOString(),
        };

        onUpdateLead({
          ...lead,
          score: newBreakdown,
          calculatedScore: newBreakdown.totalScore,
          temperature: getTemperatureFromScore(newBreakdown.totalScore),
          scoreHistory: [...(lead.scoreHistory || []), historyEntry],
          updatedAt: new Date().toISOString(),
        });
      }
      fetchTimeline();
    } finally {
      setIsRecalculating(false);
    }
  };

  const handleSaveStage = () => {
    onUpdateLead({
      ...lead,
      pipelineStage: currentStage,
      lossReason: currentStage === 'LOST' ? lossReason : undefined,
      updatedAt: new Date().toISOString()
    });
    setIsEditingStage(false);
  };

  const handleSaveActivity = async () => {
    if (!activitySubject.trim()) return;

    const activityPayload = {
      leadId: lead.id,
      companyId: lead.companyId,
      type: activityType,
      subject: activitySubject.trim(),
      description: activityNotes.trim(),
      outcome: activityOutcome,
      performedBy: currentUserName,
      performedAt: new Date().toISOString(),
    };

    if (onLogActivity) {
      await onLogActivity(lead.id, activityPayload);
    } else {
      try {
        await fetch(`/api/leads/${lead.id}/activities`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(activityPayload),
        });
      } catch {
        // ignore
      }
    }

    setIsLogActivityModalOpen(false);
    setActivitySubject('');
    setActivityNotes('');
    fetchTimeline();
  };

  const handleSaveOpportunity = async () => {
    if (!newOppTitle.trim()) return;

    const oppPayload = {
      leadId: lead.id,
      companyId: lead.companyId,
      companyName: lead.companyName,
      contactName: lead.contactName,
      contactPhone: lead.phone,
      district: lead.district,
      title: newOppTitle.trim(),
      productService: newOppProduct,
      amountUGX: Number(newOppAmount),
      stage: newOppStage,
      probability: STAGE_PROBABILITIES[newOppStage] ?? 30,
      assignedUserId: lead.assignedUserId || currentUserId,
      assignedSalesperson: lead.assignedSalesperson || currentUserName,
    };

    if (onCreateOpportunity) {
      await onCreateOpportunity(oppPayload);
    } else {
      try {
        await fetch('/api/sales/opportunities', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(oppPayload),
        });
      } catch {
        // ignore
      }
    }

    setIsNewOppModalOpen(false);
    fetchTimeline();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end bg-slate-900/40 backdrop-blur-xs transition-opacity animate-fade-in">
      <div 
        id="lead-drawer-panel"
        className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col overflow-y-auto border-l border-slate-200"
      >
        {/* Top Header */}
        <div className="p-5 border-b border-slate-200 flex items-start justify-between bg-slate-50/70 sticky top-0 z-10">
          <div className="flex-1 pr-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider bg-orange-100 text-orange-800 px-2 py-0.5 rounded">
                {lead.industry}
              </span>
              <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-slate-400" />
                {lead.district} ({lead.region || 'Western Uganda'})
              </span>
              <span className={`text-[10px] font-black px-2 py-0.5 rounded ${
                lead.salesPriority === 'HIGH' ? 'bg-rose-600 text-white' :
                lead.salesPriority === 'MEDIUM' ? 'bg-amber-500 text-white' :
                'bg-slate-200 text-slate-700'
              }`}>
                {lead.salesPriority || 'MEDIUM'} PRIORITY
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 mt-1.5">{lead.companyName}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{lead.location}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="px-6 border-b border-slate-200 bg-white flex items-center gap-4 text-xs font-bold overflow-x-auto">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-3 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'overview' ? 'border-orange-600 text-orange-600' : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Overview & Deals
          </button>
          <button
            onClick={() => setActiveTab('research')}
            className={`py-3 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'research' ? 'border-orange-600 text-orange-600' : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-orange-500" />
            <span>AI Research Brief</span>
          </button>
          <button
            onClick={() => setActiveTab('timeline')}
            className={`py-3 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'timeline' ? 'border-orange-600 text-orange-600' : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <ActivityIcon className="w-3.5 h-3.5" />
            <span>Activity & Timeline</span>
          </button>
          <button
            onClick={() => setActiveTab('scoring')}
            className={`py-3 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'scoring' ? 'border-orange-600 text-orange-600' : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>7-Dimension Score</span>
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`py-3 border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'history' ? 'border-orange-600 text-orange-600' : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Score History</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 flex-1">
          
          {/* Quick Action Bento Toolbar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              onClick={() => {
                onClose();
                onOpenAIStudio(lead);
              }}
              className="flex items-center justify-center gap-1.5 px-3 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Studio</span>
            </button>

            <button
              onClick={() => {
                onClose();
                onOpenProposalStudio(lead);
              }}
              className="flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Proposal</span>
            </button>

            <button
              onClick={() => setIsLogActivityModalOpen(true)}
              className="flex items-center justify-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Activity</span>
            </button>

            {lead.phone ? (
              <a
                href={`https://wa.me/${lead.phone.replace(/[^0-9]/g, '')}?text=Agandi%20from%20Boona%20FM`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
            ) : (
              <div className="flex items-center justify-center px-3 py-2 bg-slate-100 text-slate-400 rounded-xl text-xs font-semibold">
                No Phone
              </div>
            )}
          </div>

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <>
              {/* Recommended Next Action Callout */}
              {lead.recommendedNextAction && (
                <div className="p-4 bg-indigo-50/80 border border-indigo-200 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider">
                      Recommended Next Action
                    </span>
                    <span className="text-[10px] font-bold bg-indigo-200/80 text-indigo-900 px-2 py-0.5 rounded uppercase">
                      {lead.recommendedNextAction.urgency} Urgency
                    </span>
                  </div>
                  <p className="text-sm font-bold text-indigo-950">
                    {lead.recommendedNextAction.label}
                  </p>
                  <p className="text-xs text-indigo-800/90 leading-relaxed">
                    {lead.recommendedNextAction.reason}
                  </p>
                </div>
              )}

              {/* Pipeline & Commercial Deal Overview */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 text-sm">Commercial Deal & Pipeline Stage</h3>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setIsNewOppModalOpen(true)}
                      className="text-xs font-bold text-orange-600 hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>New Deal</span>
                    </button>
                    <button
                      onClick={() => setIsEditingStage(!isEditingStage)}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                    >
                      {isEditingStage ? 'Cancel' : 'Change Stage'}
                    </button>
                  </div>
                </div>

                {isEditingStage ? (
                  <div className="p-3 bg-slate-50 rounded-xl space-y-2">
                    <select
                      value={currentStage}
                      onChange={(e) => setCurrentStage(e.target.value as PipelineStage)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold"
                    >
                      <option value="NEW">NEW</option>
                      <option value="QUALIFIED">QUALIFIED</option>
                      <option value="CONTACTED">CONTACTED</option>
                      <option value="RESPONDED">RESPONDED / ENGAGED</option>
                      <option value="MEETING">MEETING / PITCH</option>
                      <option value="PROPOSAL">PROPOSAL SENT</option>
                      <option value="NEGOTIATION">NEGOTIATION</option>
                      <option value="WON">CLOSED WON 🎉</option>
                      <option value="LOST">CLOSED LOST</option>
                      <option value="RENEWAL">RENEWAL TRACK</option>
                    </select>

                    {currentStage === 'LOST' && (
                      <select
                        value={lossReason}
                        onChange={(e) => setLossReason(e.target.value)}
                        className="w-full bg-white border border-rose-200 rounded-lg px-2.5 py-1.5 text-xs text-rose-800 font-semibold"
                      >
                        {STANDARD_LOSS_REASONS.map((lr) => (
                          <option key={lr.key} value={lr.key}>{lr.label}</option>
                        ))}
                      </select>
                    )}

                    <button
                      onClick={handleSaveStage}
                      className="w-full py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                    >
                      Update Stage
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 bg-slate-50 rounded-xl">
                      <span className="text-slate-400 font-medium block">Current Stage</span>
                      <span className="font-bold text-slate-900 text-sm mt-0.5 block">{lead.pipelineStage}</span>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl">
                      <span className="text-slate-400 font-medium block">Est. Deal Value</span>
                      <span className="font-bold text-emerald-700 text-sm mt-0.5 block">{formatUGX(lead.estimatedOpportunityUGX)}</span>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                  <div><span className="font-semibold text-slate-700">Assigned Rep:</span> {lead.assignedSalesperson || 'Willis K.'}</div>
                  {lead.nextFollowUpDate && (
                    <div className="text-orange-700 font-semibold">
                      Follow-up: {lead.nextFollowUpDate.slice(0, 10)}
                    </div>
                  )}
                </div>
              </div>

              {/* Key Contact Persons */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                <h3 className="font-bold text-slate-900 text-sm">Key Contact Persons</h3>
                <div className="space-y-2">
                  {lead.contacts && lead.contacts.length > 0 ? (
                    lead.contacts.map((contact) => (
                      <div key={contact.id} className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">{contact.name}</span>
                          <span className="text-[10px] bg-slate-200 text-slate-700 font-semibold px-1.5 py-0.5 rounded">
                            {contact.decisionRole}
                          </span>
                        </div>
                        <div className="text-slate-600">{contact.jobTitle}</div>
                        <div className="flex flex-wrap gap-3 pt-1 text-slate-500">
                          {contact.phone && (
                            <div className="flex items-center gap-1 font-medium text-slate-800">
                              <Phone className="w-3 h-3 text-orange-600" />
                              <span>{contact.phone}</span>
                            </div>
                          )}
                          {contact.email && (
                            <div className="flex items-center gap-1">
                              <Mail className="w-3 h-3 text-slate-400" />
                              <span>{contact.email}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400 italic">No contacts added yet.</p>
                  )}
                </div>
              </div>

              {/* Advertising Trigger & Notes */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2">
                <h3 className="font-bold text-slate-900 text-sm">Advertising Trigger & Field Intelligence</h3>
                {lead.advertisingTrigger && (
                  <div className="p-2.5 bg-orange-50 border border-orange-100 rounded-xl text-xs text-orange-950">
                    <strong>Trigger:</strong> {lead.advertisingTrigger}
                  </div>
                )}
                <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                  {lead.notes || 'No field notes logged yet for this account.'}
                </p>
              </div>
            </>
          )}

          {/* TAB 2: AI COMMERCIAL BRIEF */}
          {activeTab === 'research' && (
            <AIResearchBriefView
              lead={lead}
              currentUserRole={currentUserRole}
              currentUserName={currentUserName}
              currentUserId={currentUserId}
              onOpenProposalWithProduct={() => {
                onClose();
                onOpenProposalStudio(lead);
              }}
            />
          )}

          {/* TAB 3: UNIFIED TIMELINE & ACTIVITIES */}
          {activeTab === 'timeline' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <ActivityIcon className="w-4 h-4 text-orange-600" />
                    <span>Unified Commercial & Outreach Timeline</span>
                  </h3>
                  <p className="text-xs text-slate-500">Full audit trail of human actions, system calculations, and milestones</p>
                </div>
                <button
                  onClick={() => setIsLogActivityModalOpen(true)}
                  className="px-3 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Log Touchpoint</span>
                </button>
              </div>

              {isLoadingTimeline ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Loading unified activity trail...
                </div>
              ) : (
                <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                  {timelineEvents.map((event) => {
                    const isSystem = event.category === 'SYSTEM_EVENT';
                    const isCommercial = event.category === 'COMMERCIAL_EVENT';
                    const isHuman = event.category === 'HUMAN_ACTION';

                    const dotColor = isCommercial 
                      ? (event.type === 'DEAL_WON' ? 'bg-emerald-500' : event.type === 'DEAL_LOST' ? 'bg-rose-500' : 'bg-orange-500')
                      : isSystem ? 'bg-blue-500' : 'bg-purple-500';

                    return (
                      <div key={event.id} className="relative space-y-1 text-xs">
                        <div className={`absolute -left-6 top-1 w-3 h-3 rounded-full ${dotColor} border-2 border-white shadow-xs`}></div>
                        
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1 hover:border-slate-200 transition-colors">
                          <div className="flex items-center justify-between flex-wrap gap-1">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              isCommercial ? 'bg-orange-100 text-orange-800' : isSystem ? 'bg-blue-100 text-blue-800' : 'bg-purple-100 text-purple-800'
                            }`}>
                              {event.category.replace('_', ' ')}
                            </span>
                            <span className="text-[10px] text-slate-400 font-medium">
                              {new Date(event.timestamp).toLocaleString()}
                            </span>
                          </div>

                          <div className="font-bold text-slate-900 text-xs mt-1">
                            {event.title}
                          </div>

                          {event.description && (
                            <p className="text-slate-600 text-xs leading-relaxed">
                              {event.description}
                            </p>
                          )}

                          <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 text-[10px] text-slate-500">
                            <span>Actor: <strong className="text-slate-700">{event.performedBy}</strong></span>
                            {event.outcome && (
                              <span className="font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                                {event.outcome}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {timelineEvents.length === 0 && (
                    <div className="py-8 text-center text-xs text-slate-400">
                      No events recorded yet. Log an outreach action above.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: 7-DIMENSION SCORING */}
          {activeTab === 'scoring' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                    <span>Deterministic 7-Dimension Score</span>
                    <ShieldCheck className="w-4 h-4 text-orange-600" />
                  </h3>
                  <p className="text-[11px] text-slate-500">Rule-based qualification for Western Uganda</p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="text-right">
                    <span className="text-2xl font-black text-orange-600">{lead.score.totalScore}</span>
                    <span className="text-xs font-bold text-slate-400">/100</span>
                  </div>
                  
                  {/* Recalculate Button */}
                  <button
                    onClick={handleRecalculate}
                    disabled={isRecalculating}
                    title="Recalculate Score"
                    className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-50"
                  >
                    <RotateCw className={`w-4 h-4 ${isRecalculating ? 'animate-spin text-blue-600' : ''}`} />
                  </button>

                  {/* Manual Override (Manager/Admin only) */}
                  {isManagerOrAdmin ? (
                    <button
                      onClick={() => setIsEditingScore(!isEditingScore)}
                      className="text-xs text-slate-400 hover:text-amber-700 p-1.5 rounded-lg hover:bg-amber-50"
                      title="Manual Override"
                    >
                      <SlidersHorizontal className="w-4 h-4 text-amber-600" />
                    </button>
                  ) : (
                    <span className="text-[10px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                      Rep View
                    </span>
                  )}
                </div>
              </div>

              {/* Manual Override UI */}
              {isEditingScore && isManagerOrAdmin && (
                <div className="p-3.5 bg-amber-50 rounded-xl border border-amber-200 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-amber-900">
                    <span>Manager Score Override (Audited)</span>
                  </div>

                  {overrideError && (
                    <div className="p-2 bg-red-100 text-red-800 rounded text-xs">
                      {overrideError}
                    </div>
                  )}

                  <div className="flex items-center gap-3">
                    <label className="text-xs font-semibold text-slate-700">New Score (0-100):</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={overrideScore}
                      onChange={(e) => setOverrideScore(Number(e.target.value))}
                      className="w-20 px-2 py-1 bg-white border border-amber-300 rounded text-xs font-bold"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Mandatory reason (e.g. Verified multi-station advertiser in Mbarara)..."
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white border border-amber-300 rounded text-xs placeholder:text-slate-400"
                  />
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      onClick={() => setIsEditingScore(false)}
                      className="px-2.5 py-1 bg-slate-200 text-slate-700 rounded text-xs font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSaveScoreOverride}
                      className="px-3 py-1 bg-amber-600 text-white rounded text-xs font-bold shadow-xs"
                    >
                      Save Override
                    </button>
                  </div>
                </div>
              )}

              {lead.score.isManualOverride && (
                <div className="text-[11px] bg-amber-50 text-amber-800 p-2.5 rounded-xl border border-amber-200">
                  <span className="font-bold">Manual Override Active:</span> {lead.score.manualOverrideReason}
                </div>
              )}

              {/* Dimensional Bars */}
              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="flex justify-between text-slate-600 font-medium mb-1">
                    <span>1. Market Fit (B2C Commercial Appeal)</span>
                    <span className="font-bold text-slate-900">{lead.score.marketFit} / 20</span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-orange-500 h-full rounded-full" style={{ width: `${(lead.score.marketFit / 20) * 100}%` }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-slate-600 font-medium mb-1">
                    <span>2. Advertising Need (Seasonality / Triggers)</span>
                    <span className="font-bold text-slate-900">{lead.score.advertisingNeed} / 20</span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-orange-500 h-full rounded-full" style={{ width: `${(lead.score.advertisingNeed / 20) * 100}%` }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-slate-600 font-medium mb-1">
                    <span>3. Western Uganda Relevance (Coverage Fit)</span>
                    <span className="font-bold text-slate-900">{lead.score.westernUgandaRelevance} / 20</span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-orange-500 h-full rounded-full" style={{ width: `${(lead.score.westernUgandaRelevance / 20) * 100}%` }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-slate-600 font-medium mb-1">
                    <span>4. Company Potential (Budget Size)</span>
                    <span className="font-bold text-slate-900">{lead.score.companyPotential} / 15</span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-slate-700 h-full rounded-full" style={{ width: `${(lead.score.companyPotential / 15) * 100}%` }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-slate-600 font-medium mb-1">
                    <span>5. Growth Signals (Expansion / Launch)</span>
                    <span className="font-bold text-slate-900">{lead.score.growthSignals} / 10</span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-slate-700 h-full rounded-full" style={{ width: `${(lead.score.growthSignals / 10) * 100}%` }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-slate-600 font-medium mb-1">
                    <span>6. Marketing Activity (Media Readiness)</span>
                    <span className="font-bold text-slate-900">{lead.score.marketingActivity} / 10</span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-slate-700 h-full rounded-full" style={{ width: `${(lead.score.marketingActivity / 10) * 100}%` }}></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-slate-600 font-medium mb-1">
                    <span>7. Contact Availability (Direct DM Access)</span>
                    <span className="font-bold text-slate-900">{lead.score.contactAvailability} / 5</span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-slate-700 h-full rounded-full" style={{ width: `${(lead.score.contactAvailability / 5) * 100}%` }}></div>
                  </div>
                </div>
              </div>

              {/* Evidence Tags */}
              <div className="pt-2 border-t border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Rule Evidence</p>
                <div className="flex flex-wrap gap-1.5">
                  {lead.score.evidence.map((tag, i) => (
                    <span key={i} className="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-medium">
                      • {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: SCORE HISTORY */}
          {activeTab === 'history' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Score Audit Trail</h3>
                  <p className="text-xs text-slate-500">Chronological history of all score calculations and overrides</p>
                </div>
                <span className="text-xs font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                  {lead.scoreHistory?.length || 1} Entries
                </span>
              </div>

              <div className="space-y-3">
                {lead.scoreHistory && lead.scoreHistory.length > 0 ? (
                  [...lead.scoreHistory].reverse().map((entry, idx) => (
                    <div key={entry.id || idx} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            entry.calculationSource === 'MANUAL_OVERRIDE' ? 'bg-amber-100 text-amber-900' : 'bg-blue-100 text-blue-900'
                          }`}>
                            {entry.calculationSource === 'MANUAL_OVERRIDE' ? 'Manual Override' : 'System Engine'}
                          </span>
                          <span className="text-slate-400">•</span>
                          <span className="text-slate-600 font-medium">By: {entry.calculatedBy || 'System'}</span>
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {new Date(entry.createdAt).toLocaleString()}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 font-bold">
                        <span className="text-slate-500">
                          Previous: {entry.previousScore !== null && entry.previousScore !== undefined ? `${entry.previousScore}/100` : 'None'}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-orange-600 text-sm">
                          New Score: {entry.newScore}/100
                        </span>
                      </div>

                      {entry.evidence && entry.evidence.length > 0 && (
                        <div className="text-[11px] text-slate-600 pt-1 border-t border-slate-200/60">
                          <strong>Evidence:</strong> {entry.evidence.slice(0, 3).join('; ')}
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="p-3 bg-slate-50 rounded-xl text-xs text-slate-600">
                    <p>Initial score: <strong>{lead.score.totalScore}/100</strong> (Calculated by Deterministic Engine)</p>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </div>

      {/* LOG ACTIVITY MODAL */}
      {isLogActivityModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-base">Log Sales Outreach Touchpoint</h3>
              <button
                onClick={() => setIsLogActivityModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Outreach Channel *</label>
                <select
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value as ActivityType)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800"
                >
                  <option value="PHONE_CALL">Phone Call</option>
                  <option value="WHATSAPP_MESSAGE">WhatsApp Message</option>
                  <option value="IN_PERSON_MEETING">In-Person Meeting / Field Visit</option>
                  <option value="STATION_VISIT">Station Visit / Studio Tour</option>
                  <option value="EMAIL">Email</option>
                  <option value="NOTE">Internal Strategy Note</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Subject / Objective *</label>
                <input
                  type="text"
                  placeholder="e.g. Pitched 30-spot agro campaign to Marketing Director"
                  value={activitySubject}
                  onChange={(e) => setActivitySubject(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Standard Outreach Outcome</label>
                <select
                  value={activityOutcome}
                  onChange={(e) => setActivityOutcome(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800"
                >
                  <option value="Meeting Scheduled">Meeting Scheduled</option>
                  <option value="Proposal Requested">Proposal Requested</option>
                  <option value="Verbal Commitment">Verbal Commitment</option>
                  <option value="Follow-up Required">Follow-up Required</option>
                  <option value="Gatekeeper Reached">Gatekeeper Reached</option>
                  <option value="Voicemail / No Answer">Voicemail / No Answer</option>
                  <option value="Objection Raised - Pricing">Objection Raised - Pricing</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Touchpoint Notes & Agreed Next Steps</label>
                <textarea
                  rows={3}
                  placeholder="Prospect requested spot schedule during Morning Rush Show..."
                  value={activityNotes}
                  onChange={(e) => setActivityNotes(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setIsLogActivityModalOpen(false)}
                className="px-3.5 py-1.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveActivity}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
              >
                Save Touchpoint
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE NEW OPPORTUNITY MODAL */}
      {isNewOppModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-base">Create Deal for {lead.companyName}</h3>
              <button
                onClick={() => setIsNewOppModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Opportunity Title *</label>
                <input
                  type="text"
                  value={newOppTitle}
                  onChange={(e) => setNewOppTitle(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Product Format</label>
                  <select
                    value={newOppProduct}
                    onChange={(e) => setNewOppProduct(e.target.value as ProductServiceType)}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  >
                    {STANDARD_PRODUCT_SERVICES.map((p) => (
                      <option key={p.key} value={p.key}>{p.label.split('(')[0]}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Amount (UGX) *</label>
                  <input
                    type="number"
                    value={newOppAmount}
                    onChange={(e) => setNewOppAmount(Number(e.target.value))}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Pipeline Stage</label>
                <select
                  value={newOppStage}
                  onChange={(e) => setNewOppStage(e.target.value as PipelineStage)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                >
                  <option value="QUALIFIED">Qualified</option>
                  <option value="CONTACTED">Contacted</option>
                  <option value="RESPONDED">Engaged / Replied</option>
                  <option value="MEETING">Meeting Scheduled</option>
                  <option value="PROPOSAL">Proposal Sent</option>
                  <option value="NEGOTIATION">Negotiation</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setIsNewOppModalOpen(false)}
                className="px-3.5 py-1.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveOpportunity}
                className="px-4 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
              >
                Save Deal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
