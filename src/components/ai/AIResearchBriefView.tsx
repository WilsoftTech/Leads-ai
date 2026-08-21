import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  RefreshCw,
  Clock,
  ShieldCheck,
  AlertTriangle,
  Radio,
  MapPin,
  Target,
  Users,
  MessageSquare,
  HelpCircle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  FileCheck,
  Building,
  CheckCircle2,
  TrendingUp,
  ArrowRight,
  Phone,
  Send,
  Mail,
  Calendar,
  FileText,
  Copy,
  Check,
  Edit3,
  MessageCircle,
  HelpCircle as QuestionIcon,
  AlertCircle
} from 'lucide-react';
import {
  Lead,
  LeadResearchRecord,
  StructuredSalesBrief,
  StatementClassification,
  ConfidenceLevel,
  UserRole
} from '../../types';
import {
  AISalesExecutionBrief,
  PitchArtifact,
  CallPreparationArtifact,
  MeetingPreparationArtifact,
  ObjectionAnalysisArtifact,
  FollowUpDraftArtifact,
  MeetingNotesAnalysisArtifact,
  SalesExecutionRecord,
  PitchFormat,
  ObjectionCategory,
} from '../../types/salesAssistant';

interface AIResearchBriefViewProps {
  lead: Lead;
  currentUserRole?: UserRole;
  currentUserName?: string;
  currentUserId?: string;
  onOpenProposalWithProduct?: (productType: string) => void;
}

type ExecutionTab =
  | 'BRIEF'
  | 'PITCH_WHATSAPP'
  | 'PITCH_EMAIL'
  | 'CALL_PREP'
  | 'MEETING_PREP'
  | 'OBJECTIONS'
  | 'FOLLOW_UP'
  | 'MEETING_NOTES'
  | 'RESEARCH_FACTS';

export const AIResearchBriefView: React.FC<AIResearchBriefViewProps> = ({
  lead,
  currentUserRole = 'SALES_REP',
  currentUserName = 'Willis K.',
  currentUserId = 'demo_user_rep_1',
  onOpenProposalWithProduct,
}) => {
  // Phase 4 research state
  const [researchData, setResearchData] = useState<LeadResearchRecord | null>(null);
  const [researchHistory, setResearchHistory] = useState<LeadResearchRecord[]>([]);
  const [isLoadingResearch, setIsLoadingResearch] = useState(false);
  const [showResearchHistory, setShowResearchHistory] = useState(false);

  // Phase 5 Sales Execution state
  const [activeTab, setActiveTab] = useState<ExecutionTab>('BRIEF');
  const [salesBriefRecord, setSalesBriefRecord] = useState<SalesExecutionRecord | null>(null);
  const [pitchRecord, setPitchRecord] = useState<SalesExecutionRecord | null>(null);
  const [callPrepRecord, setCallPrepRecord] = useState<SalesExecutionRecord | null>(null);
  const [meetingPrepRecord, setMeetingPrepRecord] = useState<SalesExecutionRecord | null>(null);
  const [objectionRecord, setObjectionRecord] = useState<SalesExecutionRecord | null>(null);
  const [followUpRecord, setFollowUpRecord] = useState<SalesExecutionRecord | null>(null);
  const [notesAnalysisRecord, setNotesAnalysisRecord] = useState<SalesExecutionRecord | null>(null);

  // Loading indicators
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Interactive inputs for Pitch & Objection & Notes
  const [pitchFormat, setPitchFormat] = useState<PitchFormat>('WHATSAPP_DRAFT');
  const [editableDraftText, setEditableDraftText] = useState<string>('');
  const [editableSubject, setEditableSubject] = useState<string>('');
  const [objectionInput, setObjectionInput] = useState<string>('We already do social media and distribute flyers.');
  const [objectionCategory, setObjectionCategory] = useState<ObjectionCategory>('ALREADY_ADVERTISE_ELSEWHERE');
  const [rawMeetingNotes, setRawMeetingNotes] = useState<string>('Met with Branch Manager in Ishaka. Expressed interest in morning spots for 4 weeks. Asked if rate card includes presenter mention. Promised to follow up by Wednesday with a formal schedule.');

  useEffect(() => {
    if (lead?.id) {
      fetchPhase4Research();
      fetchSalesArtifacts();
    }
  }, [lead?.id]);

  const fetchPhase4Research = async () => {
    setIsLoadingResearch(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}/research`);
      if (res.ok) {
        const data = await res.json();
        setResearchData(data.latest || null);
        setResearchHistory(data.history || []);
      }
    } catch {
      // ignore
    } finally {
      setIsLoadingResearch(false);
    }
  };

  const fetchSalesArtifacts = async () => {
    try {
      const res = await fetch(`/api/leads/${lead.id}/ai/artifacts`);
      if (res.ok) {
        const data = await res.json();
        const history: SalesExecutionRecord[] = data.history || [];
        const latestBrief = history.find((r) => r.artifactType === 'SALES_BRIEF');
        if (latestBrief) setSalesBriefRecord(latestBrief);

        const latestPitch = history.find((r) => r.artifactType === 'PITCH');
        if (latestPitch) {
          setPitchRecord(latestPitch);
          const p = latestPitch.content as PitchArtifact;
          setEditableDraftText(p.body);
          if (p.subject) setEditableSubject(p.subject);
        }

        const latestCallPrep = history.find((r) => r.artifactType === 'CALL_PREP');
        if (latestCallPrep) setCallPrepRecord(latestCallPrep);

        const latestMeetPrep = history.find((r) => r.artifactType === 'MEETING_PREP');
        if (latestMeetPrep) setMeetingPrepRecord(latestMeetPrep);

        const latestObj = history.find((r) => r.artifactType === 'OBJECTION_ANALYSIS');
        if (latestObj) setObjectionRecord(latestObj);

        const latestFollowUp = history.find((r) => r.artifactType === 'FOLLOW_UP_DRAFT');
        if (latestFollowUp) setFollowUpRecord(latestFollowUp);

        const latestNotes = history.find((r) => r.artifactType === 'MEETING_NOTES_ANALYSIS');
        if (latestNotes) setNotesAnalysisRecord(latestNotes);
      }
    } catch {
      // ignore
    }
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // 1. Generate Sales Brief
  const handleGenerateSalesBrief = async (forceRefresh = false) => {
    setIsGenerating(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}/ai/sales-brief`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forceRefresh }),
      });
      const data = await res.json();
      if (res.ok && data.record) {
        setSalesBriefRecord(data.record);
      } else {
        setErrorMessage(data.message || 'Failed to generate Sales Brief');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error generating sales brief');
    } finally {
      setIsGenerating(false);
    }
  };

  // 2. Generate Pitch Draft
  const handleGeneratePitch = async (format: PitchFormat) => {
    setIsGenerating(true);
    setErrorMessage(null);
    setPitchFormat(format);
    try {
      const res = await fetch(`/api/leads/${lead.id}/ai/pitch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format,
          targetContactName: lead.contacts?.[0]?.name || lead.contactName,
        }),
      });
      const data = await res.json();
      if (res.ok && data.record) {
        setPitchRecord(data.record);
        const p = data.record.content as PitchArtifact;
        setEditableDraftText(p.body);
        if (p.subject) setEditableSubject(p.subject);
      } else {
        setErrorMessage(data.message || 'Failed to generate pitch');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error generating pitch');
    } finally {
      setIsGenerating(false);
    }
  };

  // 3. Generate Call Prep
  const handleGenerateCallPrep = async () => {
    setIsGenerating(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}/ai/call-prep`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (res.ok && data.record) {
        setCallPrepRecord(data.record);
      } else {
        setErrorMessage(data.message || 'Failed to generate call prep');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error generating call prep');
    } finally {
      setIsGenerating(false);
    }
  };

  // 4. Generate Meeting Prep
  const handleGenerateMeetingPrep = async () => {
    setIsGenerating(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}/ai/meeting-prep`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (res.ok && data.record) {
        setMeetingPrepRecord(data.record);
      } else {
        setErrorMessage(data.message || 'Failed to generate meeting prep');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error generating meeting prep');
    } finally {
      setIsGenerating(false);
    }
  };

  // 5. Analyze Objection
  const handleAnalyzeObjection = async () => {
    if (!objectionInput.trim()) return;
    setIsGenerating(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}/ai/objection`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          objectionText: objectionInput,
          category: objectionCategory,
        }),
      });
      const data = await res.json();
      if (res.ok && data.record) {
        setObjectionRecord(data.record);
      } else {
        setErrorMessage(data.message || 'Failed to analyze objection');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error analyzing objection');
    } finally {
      setIsGenerating(false);
    }
  };

  // 6. Generate Follow-up
  const handleGenerateFollowUp = async (channel: 'WHATSAPP' | 'EMAIL' = 'WHATSAPP') => {
    setIsGenerating(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}/ai/follow-up`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel,
          lastInteractionNotes: lead.notes || 'Discovery call completed',
        }),
      });
      const data = await res.json();
      if (res.ok && data.record) {
        setFollowUpRecord(data.record);
      } else {
        setErrorMessage(data.message || 'Failed to generate follow-up');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error generating follow-up');
    } finally {
      setIsGenerating(false);
    }
  };

  // 7. Analyze Meeting Notes
  const handleAnalyzeMeetingNotes = async () => {
    if (!rawMeetingNotes.trim()) return;
    setIsGenerating(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}/ai/meeting-notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: rawMeetingNotes }),
      });
      const data = await res.json();
      if (res.ok && data.record) {
        setNotesAnalysisRecord(data.record);
      } else {
        setErrorMessage(data.message || 'Failed to analyze meeting notes');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error analyzing notes');
    } finally {
      setIsGenerating(false);
    }
  };

  // Open WhatsApp with drafted message
  const handleOpenWhatsApp = (phoneStr?: string, message?: string) => {
    const cleanPhone = (phoneStr || lead.phone || '').replace(/[^0-9]/g, '');
    const encoded = encodeURIComponent(message || editableDraftText);
    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // Open Email client with drafted email
  const handleOpenEmail = (recipient?: string, subject?: string, body?: string) => {
    const emailTo = recipient || lead.email || '';
    const subj = encodeURIComponent(subject || editableSubject || `Boona FM Broadcast Proposal: ${lead.companyName}`);
    const b = encodeURIComponent(body || editableDraftText);
    window.location.href = `mailto:${emailTo}?subject=${subj}&body=${b}`;
  };

  const getConfidenceBadge = (confidence: ConfidenceLevel) => {
    switch (confidence) {
      case 'HIGH':
        return <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">High Confidence</span>;
      case 'MEDIUM':
        return <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">Medium Confidence</span>;
      case 'LOW':
      default:
        return <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">Low Confidence</span>;
    }
  };

  const salesBrief = salesBriefRecord?.content as AISalesExecutionBrief | undefined;
  const currentPitch = pitchRecord?.content as PitchArtifact | undefined;
  const currentCallPrep = callPrepRecord?.content as CallPreparationArtifact | undefined;
  const currentMeetingPrep = meetingPrepRecord?.content as MeetingPreparationArtifact | undefined;
  const currentObjection = objectionRecord?.content as ObjectionAnalysisArtifact | undefined;
  const currentFollowUp = followUpRecord?.content as FollowUpDraftArtifact | undefined;
  const currentNotesAnalysis = notesAnalysisRecord?.content as MeetingNotesAnalysisArtifact | undefined;

  return (
    <div id="ai-sales-assistant-container" className="space-y-4">
      {/* Header & Advisory Guard */}
      <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-600 text-white flex items-center justify-center font-bold shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold text-slate-900">AI Sales Execution Assistant</h4>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-200">
                  Boona Commercial Copilot
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Actionable intelligence, personalized pitch scripts, discovery questions & meeting prep for {lead.companyName}.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleGenerateSalesBrief(Boolean(salesBriefRecord))}
              disabled={isGenerating}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-orange-600 hover:bg-orange-700 disabled:bg-orange-400 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>{salesBriefRecord ? 'Regenerate Brief' : 'Generate Sales Brief'}</span>
            </button>
          </div>
        </div>

        {/* Advisory Non-Mutation Banner */}
        <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-start gap-2 text-[11px] text-slate-600">
          <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-slate-800">Human-in-the-Loop Architecture: </span>
            Claude acts purely as an advisory intelligence assistant. Sales reps review and approve all pitches before external delivery. CRM truth and qualification scores remain 100% deterministic.
          </div>
        </div>

        {errorMessage && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Phase 5 Multi-Tab Execution Navigation */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
          {[
            { id: 'BRIEF', label: 'Sales Execution Brief', icon: Sparkles },
            { id: 'PITCH_WHATSAPP', label: 'WhatsApp Draft', icon: MessageCircle },
            { id: 'PITCH_EMAIL', label: 'Email Pitch', icon: Mail },
            { id: 'CALL_PREP', label: 'Call Prep Sheet', icon: Phone },
            { id: 'MEETING_PREP', label: 'Meeting Prep', icon: Calendar },
            { id: 'OBJECTIONS', label: 'Objection Assistant', icon: ShieldCheck },
            { id: 'FOLLOW_UP', label: 'Follow-up Draft', icon: Send },
            { id: 'MEETING_NOTES', label: 'Meeting Note Analysis', icon: FileText },
            { id: 'RESEARCH_FACTS', label: 'Phase 4 Research Details', icon: Building },
          ].map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as ExecutionTab)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. SALES EXECUTION BRIEF TAB */}
      {/* ========================================================================= */}
      {activeTab === 'BRIEF' && (
        <div className="space-y-4">
          {!salesBrief && !isGenerating && (
            <div className="p-8 bg-white border border-slate-200 rounded-2xl text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-600 mx-auto flex items-center justify-center font-bold">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">AI Sales Brief Not Generated Yet</h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                  Synthesize the top commercial questions for {lead.companyName}: Why contact? Why now? What to sell? What to say?
                </p>
              </div>
              <button
                onClick={() => handleGenerateSalesBrief(false)}
                className="px-4 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                <span>Generate AI Sales Brief</span>
              </button>
            </div>
          )}

          {isGenerating && (
            <div className="p-8 bg-white border border-slate-200 rounded-2xl text-center space-y-3">
              <RefreshCw className="w-8 h-8 text-orange-600 animate-spin mx-auto" />
              <p className="text-xs text-slate-600 font-bold">Claude is synthesizing executive sales strategy...</p>
            </div>
          )}

          {salesBrief && !isGenerating && (
            <div className="space-y-4">
              {/* Top Banner Card: Who & Why This Lead & Why Now */}
              <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Target className="w-4 h-4 text-orange-600" />
                    1. Prospect Summary & Commercial Potential
                  </span>
                  {getConfidenceBadge(salesBrief.confidence)}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Who Is This? (Prospect Summary)</span>
                    <p className="text-slate-800 leading-relaxed font-medium">{salesBrief.prospectSummary}</p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Why This Lead? (Commercial Fit)</span>
                    <p className="text-slate-800 leading-relaxed font-medium">{salesBrief.whyThisLead}</p>
                  </div>
                </div>

                {/* Why Now */}
                <div className="p-3 bg-orange-50/70 border border-orange-200 rounded-xl space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-orange-900 uppercase tracking-wider">
                      Why Now? (Timing & Trigger Signals)
                    </span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded bg-orange-200 text-orange-950">
                      {salesBrief.whyNow.urgency} URGENCY
                    </span>
                  </div>
                  <p className="text-slate-800 font-medium">{salesBrief.whyNow.evidence}</p>
                  {salesBrief.whyNow.triggers.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {salesBrief.whyNow.triggers.map((t, i) => (
                        <span key={i} className="text-[10px] font-bold bg-white text-orange-900 px-2 py-0.5 rounded border border-orange-200">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* What to Sell & Who to Approach */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-2.5">
                  <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Radio className="w-4 h-4 text-slate-500" />
                    2. What to Sell (Product Recommendation)
                  </span>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase bg-orange-100 text-orange-800 px-2 py-0.5 rounded">
                        Primary: {salesBrief.whatToSell.primaryProduct.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <h5 className="font-bold text-slate-900">{salesBrief.whatToSell.primaryProductName}</h5>
                    <p className="text-slate-600 text-[11px] leading-relaxed">{salesBrief.whatToSell.rationale}</p>
                    {onOpenProposalWithProduct && (
                      <button
                        onClick={() => onOpenProposalWithProduct(salesBrief.whatToSell.primaryProduct)}
                        className="mt-1 text-[11px] font-bold text-orange-600 hover:text-orange-700 inline-flex items-center gap-1 cursor-pointer pt-1"
                      >
                        <span>Open in Proposal Builder</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-2.5">
                  <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-slate-500" />
                    3. Who to Approach
                  </span>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{salesBrief.whoToApproach.suggestedTitle}</span>
                      {salesBrief.whoToApproach.isConfirmedInCRM ? (
                        <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">CRM Confirmed</span>
                      ) : (
                        <span className="text-[10px] font-bold bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded">Recommended Role</span>
                      )}
                    </div>
                    {salesBrief.whoToApproach.contactName && (
                      <p className="font-medium text-slate-700">Contact: {salesBrief.whoToApproach.contactName}</p>
                    )}
                    <p className="text-[11px] text-slate-600 leading-relaxed">{salesBrief.whoToApproach.approachGuidance}</p>
                  </div>
                </div>
              </div>

              {/* What to Say (Opening & Value Prop & Talking Points) */}
              <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3">
                <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-slate-500" />
                  4. What to Say (Pitch Hook & Value Proposition)
                </span>
                <div className="p-3 bg-indigo-50/60 rounded-xl border border-indigo-100 space-y-1 text-xs">
                  <span className="text-[10px] font-bold text-indigo-900 uppercase tracking-wider block">Personalized Opening Line</span>
                  <p className="text-indigo-950 font-medium italic">"{salesBrief.whatToSay.personalizedOpening}"</p>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 text-xs">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Core Value Proposition</span>
                  <p className="text-slate-800 font-medium">{salesBrief.whatToSay.coreValueProposition}</p>
                </div>
                <div className="space-y-1 text-xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Key Value Drivers</span>
                  <ul className="space-y-1 text-slate-700">
                    {salesBrief.whatToSay.keyTalkingPoints.map((tp, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{tp}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Discovery Questions */}
              <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3">
                <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <QuestionIcon className="w-4 h-4 text-slate-500" />
                  5. What to Ask (Discovery Questions)
                </span>
                <div className="space-y-2">
                  {salesBrief.whatToAsk.map((q, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold bg-slate-200 text-slate-800 px-2 py-0.5 rounded uppercase">
                          {q.category.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="font-bold text-slate-900">"{q.question}"</p>
                      <p className="text-[11px] text-slate-500"><span className="font-semibold">Goal:</span> {q.targetDiscoveryGoal}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Likely Objections & Next Action */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-2.5">
                  <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-slate-500" />
                    6. What Could Go Wrong (Objection Handling)
                  </span>
                  <div className="space-y-2">
                    {salesBrief.whatCouldGoWrong.map((obj, i) => (
                      <div key={i} className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs space-y-1">
                        <span className="text-[9px] font-black uppercase text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded">
                          {obj.category.replace(/_/g, ' ')}
                        </span>
                        <p className="font-bold text-amber-950">"{obj.objection}"</p>
                        <p className="text-[11px] text-slate-700"><span className="font-semibold">Response: </span>{obj.suggestedResponse}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                      <ArrowRight className="w-4 h-4 text-emerald-700" />
                      7. Recommended Next Action
                    </span>
                    <div className="p-3 bg-white rounded-xl border border-emerald-100 text-xs space-y-1.5">
                      <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">Next Immediate Step</span>
                      <p className="font-bold text-slate-900 text-sm">{salesBrief.whatNext.recommendedNextAction}</p>
                      <p className="text-[11px] text-slate-600">{salesBrief.whatNext.reason}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-emerald-100">
                    <button
                      onClick={() => {
                        setActiveTab('PITCH_WHATSAPP');
                        handleGeneratePitch('WHATSAPP_DRAFT');
                      }}
                      className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Prepare WhatsApp</span>
                    </button>
                    <button
                      onClick={() => {
                        setActiveTab('CALL_PREP');
                        handleGenerateCallPrep();
                      }}
                      className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Prepare Call</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. WHATSAPP PITCH DRAFT TAB */}
      {/* ========================================================================= */}
      {activeTab === 'PITCH_WHATSAPP' && (
        <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              WhatsApp Message Generator (Human-Approved Delivery)
            </span>
            <button
              onClick={() => handleGeneratePitch('WHATSAPP_DRAFT')}
              disabled={isGenerating}
              className="text-xs font-bold text-orange-600 bg-orange-50 hover:bg-orange-100 px-3 py-1.5 rounded-xl cursor-pointer flex items-center gap-1"
            >
              <RefreshCw className={`w-3 h-3 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>Regenerate Draft</span>
            </button>
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-bold text-slate-600 block">
              Review and Edit WhatsApp Message Draft:
            </label>
            <textarea
              rows={6}
              value={editableDraftText}
              onChange={(e) => setEditableDraftText(e.target.value)}
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-sans focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500 leading-relaxed"
              placeholder="Click Regenerate Draft or type custom message..."
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              <span>Target: {lead.phone || 'No phone recorded'}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => copyToClipboard(editableDraftText, 'whatsapp')}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                {copiedKey === 'whatsapp' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'whatsapp' ? 'Copied' : 'Copy Message'}</span>
              </button>
              <button
                onClick={() => handleOpenWhatsApp(lead.phone, editableDraftText)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Open WhatsApp</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. EMAIL PITCH TAB */}
      {/* ========================================================================= */}
      {activeTab === 'PITCH_EMAIL' && (
        <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-indigo-600" />
              Formal Commercial Email Draft
            </span>
            <button
              onClick={() => handleGeneratePitch('EMAIL_DRAFT')}
              disabled={isGenerating}
              className="text-xs font-bold text-orange-600 bg-orange-50 hover:bg-orange-100 px-3 py-1.5 rounded-xl cursor-pointer flex items-center gap-1"
            >
              <RefreshCw className={`w-3 h-3 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>Regenerate Email</span>
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Subject Line</label>
              <input
                type="text"
                value={editableSubject}
                onChange={(e) => setEditableSubject(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-bold focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                placeholder="Subject line..."
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Email Body</label>
              <textarea
                rows={8}
                value={editableDraftText}
                onChange={(e) => setEditableDraftText(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-sans focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 leading-relaxed"
                placeholder="Email content..."
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="text-xs text-slate-500">
              Recipient: {lead.email || 'No email recorded'}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => copyToClipboard(`Subject: ${editableSubject}\n\n${editableDraftText}`, 'email')}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                {copiedKey === 'email' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'email' ? 'Copied' : 'Copy Email'}</span>
              </button>
              <button
                onClick={() => handleOpenEmail(lead.email, editableSubject, editableDraftText)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Open Email Client</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. CALL PREP SHEET TAB */}
      {/* ========================================================================= */}
      {activeTab === 'CALL_PREP' && (
        <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Phone className="w-4 h-4 text-slate-600" />
              Before-Call Cheat Sheet (Live Phone Guidance)
            </span>
            <button
              onClick={handleGenerateCallPrep}
              disabled={isGenerating}
              className="text-xs font-bold text-orange-600 bg-orange-50 hover:bg-orange-100 px-3 py-1.5 rounded-xl cursor-pointer flex items-center gap-1"
            >
              <RefreshCw className={`w-3 h-3 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>{currentCallPrep ? 'Refresh Call Prep' : 'Generate Call Prep'}</span>
            </button>
          </div>

          {!currentCallPrep && !isGenerating && (
            <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-100">
              Click Generate Call Prep to produce an objective-driven calling sheet.
            </div>
          )}

          {currentCallPrep && (
            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Call Objective</span>
                <p className="font-bold text-slate-900">{currentCallPrep.objective}</p>
              </div>

              <div className="p-3 bg-indigo-50/60 rounded-xl border border-indigo-100 space-y-1">
                <span className="text-[10px] font-bold text-indigo-900 uppercase tracking-wider block">Immediate Verbal Opener (15 Seconds)</span>
                <p className="text-indigo-950 font-medium italic">"{currentCallPrep.openingLine}"</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Key Discovery Questions</span>
                  <ul className="space-y-1 text-slate-700">
                    {currentCallPrep.discoveryQuestions.map((q, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="font-bold text-orange-600">•</span>
                        <span>{q}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200 space-y-1.5">
                  <span className="text-[10px] font-bold text-amber-900 uppercase tracking-wider block">Anticipated Objection Pivot</span>
                  {currentCallPrep.likelyObjections.map((obj, i) => (
                    <div key={i} className="space-y-1">
                      <p className="font-bold text-amber-950">"{obj.objection}"</p>
                      <p className="text-[11px] text-slate-700"><span className="font-semibold">Pivot: </span>{obj.suggestedResponse}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">Desired Next Step to Close Before Hanging Up</span>
                  <p className="font-bold text-emerald-950">{currentCallPrep.desiredNextStep}</p>
                </div>
                <button
                  onClick={() => copyToClipboard(`Opener: ${currentCallPrep.openingLine}\nGoal: ${currentCallPrep.desiredNextStep}`, 'call_cheat')}
                  className="px-3 py-1.5 bg-white border border-emerald-300 text-emerald-800 rounded-xl text-xs font-bold cursor-pointer"
                >
                  {copiedKey === 'call_cheat' ? 'Copied' : 'Copy Sheet'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. MEETING PREPARATION TAB */}
      {/* ========================================================================= */}
      {activeTab === 'MEETING_PREP' && (
        <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-slate-600" />
              In-Person / Virtual Meeting Preparation Guide
            </span>
            <button
              onClick={handleGenerateMeetingPrep}
              disabled={isGenerating}
              className="text-xs font-bold text-orange-600 bg-orange-50 hover:bg-orange-100 px-3 py-1.5 rounded-xl cursor-pointer flex items-center gap-1"
            >
              <RefreshCw className={`w-3 h-3 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>{currentMeetingPrep ? 'Refresh Guide' : 'Generate Meeting Guide'}</span>
            </button>
          </div>

          {!currentMeetingPrep && !isGenerating && (
            <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-100">
              Generate structured meeting agenda, discovery goals, and commercial packaging.
            </div>
          )}

          {currentMeetingPrep && (
            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Meeting Objective</span>
                <p className="font-bold text-slate-900">{currentMeetingPrep.meetingObjective}</p>
              </div>

              {/* Recommended Agenda */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Recommended Meeting Agenda</span>
                <div className="space-y-1.5">
                  {currentMeetingPrep.recommendedAgenda.map((step) => (
                    <div key={step.stepNumber} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold bg-white text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                          {step.durationMinutes} min
                        </span>
                        <span className="font-bold text-slate-900">{step.stepNumber}. {step.topic}</span>
                      </div>
                      <span className="text-[11px] text-slate-500">{step.objective}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. OBJECTION ASSISTANT TAB */}
      {/* ========================================================================= */}
      {activeTab === 'OBJECTIONS' && (
        <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-amber-600" />
              Objection Analysis & Counter-Strategy Engine
            </span>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5 text-xs">
            <div className="flex flex-wrap gap-2 items-center justify-between">
              <span className="font-bold text-slate-700">Enter Prospect Objection:</span>
              <select
                value={objectionCategory}
                onChange={(e) => setObjectionCategory(e.target.value as ObjectionCategory)}
                className="p-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700"
              >
                <option value="PRICE">PRICE / BUDGET</option>
                <option value="ALREADY_ADVERTISE_ELSEWHERE">ALREADY ADVERTISE ELSEWHERE</option>
                <option value="NOT_INTERESTED">NOT INTERESTED</option>
                <option value="SEND_RATE_CARD">SEND RATE CARD</option>
                <option value="NEED_TO_THINK">NEED TO THINK</option>
                <option value="CALL_LATER">CALL LATER</option>
                <option value="BAD_TIMING">BAD TIMING</option>
                <option value="NEED_OWNER_APPROVAL">NEED OWNER APPROVAL</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={objectionInput}
              onChange={(e) => setObjectionInput(e.target.value)}
              className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800"
              placeholder="e.g. Your rates are too high, we don't get returns from radio..."
            />
            <button
              onClick={handleAnalyzeObjection}
              disabled={isGenerating || !objectionInput.trim()}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:bg-amber-400 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Analyze Objection</span>
            </button>
          </div>

          {currentObjection && (
            <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase text-amber-900 bg-amber-100 px-2 py-0.5 rounded">
                  {currentObjection.objectionCategory.replace(/_/g, ' ')}
                </span>
                {getConfidenceBadge(currentObjection.confidence)}
              </div>
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">Underlying Psychology</span>
                <p className="text-slate-800 font-medium">{currentObjection.likelyMeaning}</p>
              </div>
              <div className="p-3 bg-white rounded-xl border border-amber-100 space-y-1">
                <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">Recommended Verbal Response</span>
                <p className="text-slate-900 font-bold leading-relaxed">"{currentObjection.suggestedResponse}"</p>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Follow-Up Question to Reclaim Control</span>
                <p className="text-slate-700 italic">"{currentObjection.followUpQuestion}"</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7. FOLLOW-UP TAB */}
      {/* ========================================================================= */}
      {activeTab === 'FOLLOW_UP' && (
        <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Send className="w-4 h-4 text-blue-600" />
              Smart Follow-up Assistant
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleGenerateFollowUp('WHATSAPP')}
                disabled={isGenerating}
                className="px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-xl text-xs font-bold cursor-pointer"
              >
                WhatsApp Follow-up
              </button>
              <button
                onClick={() => handleGenerateFollowUp('EMAIL')}
                disabled={isGenerating}
                className="px-3 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-xl text-xs font-bold cursor-pointer"
              >
                Email Follow-up
              </button>
            </div>
          </div>

          {currentFollowUp && (
            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Recommended Timing & Objective</span>
                <p className="font-bold text-slate-900">{currentFollowUp.recommendedTiming} • {currentFollowUp.followUpObjective}</p>
              </div>
              <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Message Draft</span>
                <p className="text-slate-800 whitespace-pre-wrap leading-relaxed">{currentFollowUp.messageDraft}</p>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={() => copyToClipboard(currentFollowUp.messageDraft, 'followup')}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  {copiedKey === 'followup' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'followup' ? 'Copied' : 'Copy Draft'}</span>
                </button>
                {currentFollowUp.recommendedChannel === 'WHATSAPP' && (
                  <button
                    onClick={() => handleOpenWhatsApp(lead.phone, currentFollowUp.messageDraft)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send via WhatsApp</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 8. POST-MEETING NOTE ANALYSIS TAB */}
      {/* ========================================================================= */}
      {activeTab === 'MEETING_NOTES' && (
        <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-slate-600" />
              Post-Meeting Intelligence & Action Item Extractor
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <label className="font-bold text-slate-700 block">Enter Meeting / Call Notes:</label>
            <textarea
              rows={3}
              value={rawMeetingNotes}
              onChange={(e) => setRawMeetingNotes(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800"
              placeholder="Paste raw notes from your conversation..."
            />
            <button
              onClick={handleAnalyzeMeetingNotes}
              disabled={isGenerating || !rawMeetingNotes.trim()}
              className="px-4 py-2 bg-orange-600 hover:bg-orange-700 disabled:bg-orange-400 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Analyze Notes</span>
            </button>
          </div>

          {currentNotesAnalysis && (
            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Meeting Synthesis</span>
                <p className="text-slate-800 font-medium">{currentNotesAnalysis.summary}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-200 space-y-1.5">
                  <span className="text-[10px] font-bold text-emerald-900 uppercase tracking-wider block">Action Items</span>
                  <ul className="space-y-1 text-slate-800">
                    {currentNotesAnalysis.actionItems.map((ai, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{ai.item} ({ai.assignee})</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-3 bg-indigo-50/60 rounded-xl border border-indigo-200 space-y-1.5">
                  <span className="text-[10px] font-bold text-indigo-900 uppercase tracking-wider block">Commitments Made</span>
                  <ul className="space-y-1 text-slate-800">
                    {currentNotesAnalysis.commitmentsMade.map((c, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="font-bold text-indigo-600">•</span>
                        <span>[{c.byWhom}] {c.commitment}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 9. PHASE 4 BUSINESS RESEARCH TAB (PRESERVED FULLY) */}
      {/* ========================================================================= */}
      {activeTab === 'RESEARCH_FACTS' && researchData?.brief && (
        <div className="space-y-4">
          <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900">Phase 4 Business Research Brief (v{researchData.version})</span>
              {getConfidenceBadge(researchData.confidence)}
            </div>
            <p className="text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100">
              {researchData.brief.companyOverview.summary}
            </p>
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Commercial Signals</span>
              {researchData.brief.businessSignals.map((sig, i) => (
                <div key={i} className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-bold bg-slate-200 px-1.5 py-0.5 rounded">{sig.classification}</span>
                    <span className="font-bold text-slate-800">{sig.signal}</span>
                  </div>
                  <p className="text-[11px] text-slate-500">{sig.evidence}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
