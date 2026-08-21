import React, { useState, useMemo } from 'react';
import { 
  Flame, 
  ThermometerSun, 
  Snowflake, 
  Phone, 
  MessageSquare, 
  Users,
  Sparkles, 
  Calendar, 
  Clock, 
  Info, 
  ChevronRight, 
  Filter, 
  Search, 
  RotateCw, 
  ShieldAlert, 
  SlidersHorizontal,
  ArrowUpDown,
  Send,
  Building2,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  FileText
} from 'lucide-react';
import { 
  Lead, 
  SalesPriority, 
  LeadTemperature, 
  TriggerUrgency, 
  UserRole,
  RecommendedNextActionType,
  Opportunity,
  Activity,
  FollowUp
} from '../../types';
import { rankLeadsForSalesQueue } from '../../utils/scoringEngine';
import { RevenueWorkflowFunnelBar } from '../workflow/RevenueWorkflowFunnelBar';
import { CallExecutionModal } from '../workflow/CallExecutionModal';
import { WhatsAppExecutionModal } from '../workflow/WhatsAppExecutionModal';
import { MeetingExecutionModal } from '../workflow/MeetingExecutionModal';

interface SalesQueueViewProps {
  leads: Lead[];
  opportunities?: Opportunity[];
  activities?: Activity[];
  followUps?: FollowUp[];
  currentUserRole: UserRole;
  currentUserId?: string;
  currentUserName?: string;
  onSelectLead: (lead: Lead) => void;
  onOpenPitchModal: (lead: Lead) => void;
  onOpenProposalModal?: (lead: Lead) => void;
  onRecalculateScore: (leadId: string) => Promise<void>;
  onManualOverrideScore?: (leadId: string, score: number, reason: string) => Promise<void>;
  onLogActivity?: (lead: Lead, type: string) => void;
  onExecuteCallWorkflow?: (payload: any) => Promise<void>;
  onExecuteWhatsAppWorkflow?: (payload: any) => Promise<void>;
  onExecuteMeetingWorkflow?: (payload: any) => Promise<void>;
}

export const SalesQueueView: React.FC<SalesQueueViewProps> = ({
  leads,
  opportunities = [],
  activities = [],
  followUps = [],
  currentUserRole,
  currentUserId,
  currentUserName,
  onSelectLead,
  onOpenPitchModal,
  onOpenProposalModal,
  onRecalculateScore,
  onManualOverrideScore,
  onLogActivity,
  onExecuteCallWorkflow,
  onExecuteWhatsAppWorkflow,
  onExecuteMeetingWorkflow
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPriority, setSelectedPriority] = useState<string>('ALL');
  const [selectedTemperature, setSelectedTemperature] = useState<string>('ALL');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('ALL');
  const [selectedTrigger, setSelectedTrigger] = useState<string>('ALL');
  const [selectedAction, setSelectedAction] = useState<string>('ALL');
  const [activeReasonLeadId, setActiveReasonLeadId] = useState<string | null>(null);

  // Execution Modals State
  const [callModalLead, setCallModalLead] = useState<Lead | null>(null);
  const [whatsAppModalLead, setWhatsAppModalLead] = useState<Lead | null>(null);
  const [meetingModalLead, setMeetingModalLead] = useState<Lead | null>(null);

  // Manual Override State
  const [overrideModalLead, setOverrideModalLead] = useState<Lead | null>(null);
  const [overrideScoreInput, setOverrideScoreInput] = useState<number>(85);
  const [overrideReasonInput, setOverrideReasonInput] = useState<string>('');
  const [overrideError, setOverrideError] = useState<string | null>(null);
  const [isSubmittingOverride, setIsSubmittingOverride] = useState(false);

  // Recalculating state
  const [recalculatingId, setRecalculatingId] = useState<string | null>(null);

  // RBAC scope note
  const isManagerOrAdmin = currentUserRole === 'SALES_MANAGER' || currentUserRole === 'ADMIN';

  // Extract unique districts and triggers
  const uniqueDistricts = useMemo(() => {
    const set = new Set<string>();
    leads.forEach(l => {
      if (l.district) set.add(l.district);
    });
    return Array.from(set).sort();
  }, [leads]);

  // Filter leads
  const filteredLeads = useMemo(() => {
    let list = leads.filter(l => !l.isArchived);

    // Sales Rep scoping (if rep, see assigned only)
    if (currentUserRole === 'SALES_REP' && currentUserId) {
      list = list.filter(l => l.assignedUserId === currentUserId || !l.assignedUserId);
    }

    if (selectedPriority !== 'ALL') {
      list = list.filter(l => l.salesPriority === selectedPriority);
    }

    if (selectedTemperature !== 'ALL') {
      list = list.filter(l => l.temperature === selectedTemperature);
    }

    if (selectedDistrict !== 'ALL') {
      list = list.filter(l => l.district.toLowerCase() === selectedDistrict.toLowerCase());
    }

    if (selectedTrigger !== 'ALL') {
      list = list.filter(l => 
        (l.advertisingTrigger && l.advertisingTrigger.toLowerCase().includes(selectedTrigger.toLowerCase())) ||
        (l.notes && l.notes.toLowerCase().includes(selectedTrigger.toLowerCase()))
      );
    }

    if (selectedAction !== 'ALL') {
      list = list.filter(l => l.recommendedNextAction?.action === selectedAction);
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      list = list.filter(l => 
        l.companyName.toLowerCase().includes(q) ||
        l.industry.toLowerCase().includes(q) ||
        l.district.toLowerCase().includes(q) ||
        (l.contactName && l.contactName.toLowerCase().includes(q)) ||
        (l.phone && l.phone.includes(q)) ||
        (l.notes && l.notes.toLowerCase().includes(q)) ||
        (l.advertisingTrigger && l.advertisingTrigger.toLowerCase().includes(q))
      );
    }

    // Return deterministically ranked queue
    return rankLeadsForSalesQueue(list);
  }, [
    leads, 
    currentUserRole, 
    currentUserId, 
    selectedPriority, 
    selectedTemperature, 
    selectedDistrict, 
    selectedTrigger, 
    selectedAction, 
    searchTerm
  ]);

  const handleRecalculate = async (e: React.MouseEvent, leadId: string) => {
    e.stopPropagation();
    try {
      setRecalculatingId(leadId);
      await onRecalculateScore(leadId);
    } finally {
      setRecalculatingId(null);
    }
  };

  const handleOpenOverrideModal = (e: React.MouseEvent, lead: Lead) => {
    e.stopPropagation();
    setOverrideModalLead(lead);
    setOverrideScoreInput(lead.manualOverrideScore ?? lead.score.totalScore);
    setOverrideReasonInput(lead.manualOverrideReason || '');
    setOverrideError(null);
  };

  const handleSubmitOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideModalLead || !onManualOverrideScore) return;

    if (overrideScoreInput < 0 || overrideScoreInput > 100 || isNaN(overrideScoreInput)) {
      setOverrideError('Score must be a number between 0 and 100.');
      return;
    }

    if (!overrideReasonInput.trim() || overrideReasonInput.trim().length < 3) {
      setOverrideError('Detailed reason is required to justify manual override.');
      return;
    }

    try {
      setIsSubmittingOverride(true);
      await onManualOverrideScore(overrideModalLead.id, overrideScoreInput, overrideReasonInput.trim());
      setOverrideModalLead(null);
    } catch (err: any) {
      setOverrideError(err.message || 'Failed to save manual override');
    } finally {
      setIsSubmittingOverride(false);
    }
  };

  const formatUGX = (amount?: number | null) => {
    if (!amount) return 'UGX 0';
    if (amount >= 1000000000) return `UGX ${(amount / 1000000000).toFixed(1)}B`;
    if (amount >= 1000000) return `UGX ${(amount / 1000000).toFixed(1)}M`;
    return `UGX ${amount.toLocaleString()}`;
  };

  const getPriorityBadge = (priority?: SalesPriority) => {
    switch (priority) {
      case 'HIGH':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-black bg-rose-600 text-white px-2.5 py-0.5 rounded-md shadow-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            HIGH
          </span>
        );
      case 'MEDIUM':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-amber-500 text-white px-2.5 py-0.5 rounded-md shadow-xs">
            MEDIUM
          </span>
        );
      case 'LOW':
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-slate-200 text-slate-700 px-2 py-0.5 rounded-md">
            LOW
          </span>
        );
    }
  };

  const getTemperatureBadge = (temp: LeadTemperature, score: number) => {
    if (temp === 'HOT' || score >= 80) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
          <Flame className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
          HOT ({score})
        </span>
      );
    }
    if (temp === 'WARM' || (score >= 60 && score < 80)) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
          <ThermometerSun className="w-3.5 h-3.5 text-amber-600" />
          WARM ({score})
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
        <Snowflake className="w-3.5 h-3.5 text-slate-400" />
        COLD ({score})
      </span>
    );
  };

  const getUrgencyBadge = (urgency?: TriggerUrgency) => {
    switch (urgency) {
      case 'CRITICAL':
        return <span className="text-[10px] font-black text-rose-700 bg-rose-100 px-1.5 py-0.2 rounded uppercase">Critical</span>;
      case 'HIGH':
        return <span className="text-[10px] font-bold text-orange-700 bg-orange-100 px-1.5 py-0.2 rounded uppercase">High</span>;
      case 'MEDIUM':
        return <span className="text-[10px] font-semibold text-amber-700 bg-amber-100 px-1.5 py-0.2 rounded uppercase">Medium</span>;
      case 'LOW':
      default:
        return <span className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded uppercase">Standard</span>;
    }
  };

  const executeAction = (e: React.MouseEvent, lead: Lead) => {
    e.stopPropagation();
    const action = lead.recommendedNextAction?.action;
    if (action === 'QUALIFY_AND_CALL') {
      if (lead.phone) {
        window.location.href = `tel:${lead.phone}`;
      } else {
        onSelectLead(lead);
      }
    } else if (action === 'FOLLOW_UP') {
      if (lead.phone) {
        const cleanPhone = lead.phone.replace(/[^0-9]/g, '');
        const msg = encodeURIComponent(`Agandi from Boona 92.9 FM! Following up on our radio campaign discussion for ${lead.companyName}.`);
        window.open(`https://wa.me/${cleanPhone}?text=${msg}`, '_blank');
      } else {
        onOpenPitchModal(lead);
      }
    } else if (action === 'PREPARE_PROPOSAL' && onOpenProposalModal) {
      onOpenProposalModal(lead);
    } else {
      onOpenPitchModal(lead);
    }
  };

  // Workflow Execution Handlers
  const handleExecuteCall = async (payload: any) => {
    if (onExecuteCallWorkflow) {
      await onExecuteCallWorkflow(payload);
    } else {
      try {
        await fetch('/api/sales/workflow/call', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } catch (e) {
        console.warn('Call workflow fallback', e);
      }
    }
  };

  const handleExecuteWhatsApp = async (payload: any) => {
    if (onExecuteWhatsAppWorkflow) {
      await onExecuteWhatsAppWorkflow(payload);
    } else {
      try {
        await fetch('/api/sales/workflow/whatsapp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } catch (e) {
        console.warn('WhatsApp workflow fallback', e);
      }
    }
  };

  const handleExecuteMeeting = async (payload: any) => {
    if (onExecuteMeetingWorkflow) {
      await onExecuteMeetingWorkflow(payload);
    } else {
      try {
        await fetch('/api/sales/workflow/meeting', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } catch (e) {
        console.warn('Meeting workflow fallback', e);
      }
    }
  };

  const handleExecuteQuickAction = (actionType: 'CALL' | 'WHATSAPP' | 'MEETING') => {
    const target = filteredLeads[0] || leads[0];
    if (!target) return;
    if (actionType === 'CALL') setCallModalLead(target);
    if (actionType === 'WHATSAPP') setWhatsAppModalLead(target);
    if (actionType === 'MEETING') setMeetingModalLead(target);
  };

  return (
    <div id="sales-queue-view" className="space-y-4">
      {/* Daily Revenue Workflow Funnel Bar */}
      <RevenueWorkflowFunnelBar
        leads={leads}
        opportunities={opportunities}
        activities={activities}
        followUps={followUps}
        onOpenQuickAction={handleExecuteQuickAction}
      />

      {/* Top Header Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-slate-900 tracking-tight">Sales Prioritization Queue</h1>
              <span className="px-2.5 py-0.5 text-xs font-bold bg-orange-100 text-orange-800 rounded-full">
                {filteredLeads.length} In Queue
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Deterministic 7-dimension rank answering: <strong className="text-slate-700">"Which leads should Boona salespeople contact first, and why?"</strong>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs px-3 py-1.5 bg-slate-100 text-slate-700 font-semibold rounded-xl border border-slate-200 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-orange-600" />
              Role: <strong className="text-slate-900">{currentUserRole}</strong>
            </span>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {/* Search */}
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search company, contact, district..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-orange-500"
            />
          </div>

          {/* Sales Priority Filter */}
          <div>
            <select
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-orange-500"
            >
              <option value="ALL">Priority: All</option>
              <option value="HIGH">High Priority</option>
              <option value="MEDIUM">Medium Priority</option>
              <option value="LOW">Low Priority</option>
            </select>
          </div>

          {/* Temperature Filter */}
          <div>
            <select
              value={selectedTemperature}
              onChange={(e) => setSelectedTemperature(e.target.value)}
              className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-orange-500"
            >
              <option value="ALL">Temp: All</option>
              <option value="HOT">Hot (80-100)</option>
              <option value="WARM">Warm (60-79)</option>
              <option value="COLD">Cold (0-59)</option>
            </select>
          </div>

          {/* District Filter */}
          <div>
            <select
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-orange-500"
            >
              <option value="ALL">District: All</option>
              {uniqueDistricts.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {/* Action Filter */}
          <div>
            <select
              value={selectedAction}
              onChange={(e) => setSelectedAction(e.target.value)}
              className="w-full py-1.5 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-orange-500"
            >
              <option value="ALL">Action: All</option>
              <option value="CALL_IMMEDIATELY">Call Immediately</option>
              <option value="SEND_WHATSAPP_PITCH">WhatsApp Pitch</option>
              <option value="SCHEDULE_DISCOVERY_MEETING">Discovery Meeting</option>
              <option value="SEND_CUSTOM_PROPOSAL">Send Proposal</option>
              <option value="CLOSE_CONTRACT_RENEWAL">Close Renewal</option>
              <option value="NURTURE_LONG_TERM">Nurture</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Queue Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-bold w-12 text-center">Rank</th>
                <th className="px-4 py-3 font-bold min-w-[200px]">Company & Contact</th>
                <th className="px-4 py-3 font-bold">Qualification</th>
                <th className="px-4 py-3 font-bold">Sales Priority</th>
                <th className="px-4 py-3 font-bold min-w-[170px]">Trigger & Urgency</th>
                <th className="px-4 py-3 font-bold min-w-[180px]">Recommended Action</th>
                <th className="px-4 py-3 font-bold">Follow-Up</th>
                <th className="px-4 py-3 font-bold">Assigned</th>
                <th className="px-4 py-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLeads.map((lead, idx) => {
                const isOverdue = lead.nextFollowUpDate && new Date(lead.nextFollowUpDate).getTime() < new Date().setHours(0, 0, 0, 0);
                const isDueToday = lead.nextFollowUpDate && new Date(lead.nextFollowUpDate).toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10);
                const isManualOverride = lead.score.isManualOverride;

                return (
                  <tr 
                    key={lead.id}
                    onClick={() => onSelectLead(lead)}
                    className={`hover:bg-orange-50/40 transition-colors cursor-pointer ${
                      lead.salesPriority === 'HIGH' ? 'bg-rose-50/20' : ''
                    }`}
                  >
                    {/* Rank Badge */}
                    <td className="px-4 py-3.5 text-center font-black text-slate-500">
                      <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-black ${
                        idx === 0 ? 'bg-amber-400 text-amber-950 shadow-xs' :
                        idx === 1 ? 'bg-slate-300 text-slate-900' :
                        idx === 2 ? 'bg-amber-700 text-amber-100' :
                        'bg-slate-100 text-slate-600'
                      }`}>
                        {idx + 1}
                      </span>
                    </td>

                    {/* Company & Contact Info */}
                    <td className="px-4 py-3.5">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="font-bold text-slate-900 text-sm">{lead.companyName}</p>
                        </div>
                        <div className="flex items-center gap-1 text-slate-500 mt-0.5">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{lead.district}</span>
                          <span>•</span>
                          <span>{lead.industry}</span>
                        </div>
                        {lead.contactName && (
                          <p className="text-[11px] text-slate-600 font-medium mt-0.5">
                            {lead.contactName} ({lead.contactTitle || 'Decision Maker'}) {lead.phone && `• ${lead.phone}`}
                          </p>
                        )}
                      </div>
                    </td>

                    {/* Qualification & Temperature */}
                    <td className="px-4 py-3.5">
                      <div className="space-y-1">
                        {getTemperatureBadge(lead.temperature, lead.score.totalScore)}
                        {isManualOverride && (
                          <p className="text-[9px] text-amber-700 font-bold bg-amber-50 px-1.5 py-0.2 rounded w-fit">
                            Manual Override
                          </p>
                        )}
                        <p className="text-[10px] text-slate-400">
                          Opp: {formatUGX(lead.estimatedOpportunityUGX)}
                        </p>
                      </div>
                    </td>

                    {/* Sales Priority + Reasons Tooltip */}
                    <td className="px-4 py-3.5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                          {getPriorityBadge(lead.salesPriority)}
                          <span className="text-[10px] font-bold text-slate-400">
                            P-Score: {lead.priorityScore || 50}
                          </span>
                        </div>

                        {/* Priority reasons trigger */}
                        {lead.priorityReasons && lead.priorityReasons.length > 0 && (
                          <div className="relative">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveReasonLeadId(activeReasonLeadId === lead.id ? null : lead.id);
                              }}
                              className="text-[10px] font-medium text-orange-600 hover:text-orange-800 flex items-center gap-0.5 underline decoration-dotted"
                            >
                              <Info className="w-3 h-3" />
                              <span>Why rank #{idx + 1}?</span>
                            </button>

                            {/* Reasons popover */}
                            {activeReasonLeadId === lead.id && (
                              <div 
                                onClick={(e) => e.stopPropagation()}
                                className="absolute left-0 top-full mt-1 z-30 w-72 p-3 bg-slate-900 text-white rounded-xl shadow-xl border border-slate-700 text-xs space-y-1.5"
                              >
                                <p className="font-bold text-orange-300 text-[11px] uppercase tracking-wider">
                                  Priority Drivers
                                </p>
                                <ul className="list-disc list-inside space-y-1 text-slate-200 text-[11px]">
                                  {lead.priorityReasons.map((r, ri) => (
                                    <li key={ri}>{r}</li>
                                  ))}
                                </ul>
                                <button 
                                  onClick={() => setActiveReasonLeadId(null)}
                                  className="text-[10px] text-slate-400 hover:text-white pt-1 block"
                                >
                                  Close
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Advertising Trigger & Urgency */}
                    <td className="px-4 py-3.5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                          {getUrgencyBadge(lead.triggerUrgency)}
                        </div>
                        <p className="text-xs text-slate-700 line-clamp-2">
                          {lead.advertisingTrigger || lead.notes || 'Seasonal brand awareness'}
                        </p>
                      </div>
                    </td>

                    {/* Recommended Next Action */}
                    <td className="px-4 py-3.5">
                      {lead.recommendedNextAction ? (
                        <div className="space-y-1.5">
                          <button
                            onClick={(e) => executeAction(e, lead)}
                            className="w-full text-left px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 rounded-lg text-xs font-bold transition-colors flex items-center justify-between gap-1 group"
                          >
                            <span className="truncate">{lead.recommendedNextAction.label}</span>
                            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-indigo-600 group-hover:translate-x-0.5 transition-transform" />
                          </button>
                          <p className="text-[10px] text-slate-500 line-clamp-1">
                            {lead.recommendedNextAction.reason}
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-xs">No pending action</span>
                      )}
                    </td>

                    {/* Next Follow Up */}
                    <td className="px-4 py-3.5">
                      <div className="space-y-0.5">
                        {lead.nextFollowUpDate ? (
                          <span className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded ${
                            isOverdue ? 'bg-red-100 text-red-800' :
                            isDueToday ? 'bg-amber-100 text-amber-800' :
                            'bg-slate-100 text-slate-700'
                          }`}>
                            {isOverdue ? `Overdue (${lead.nextFollowUpDate.slice(0, 10)})` :
                             isDueToday ? 'Due Today' :
                             lead.nextFollowUpDate.slice(0, 10)}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">None set</span>
                        )}
                        {lead.lastContactedDate && (
                          <p className="text-[10px] text-slate-400">
                            Last: {lead.lastContactedDate.slice(0, 10)}
                          </p>
                        )}
                      </div>
                    </td>

                    {/* Assigned Salesperson */}
                    <td className="px-4 py-3.5">
                      <span className="text-xs font-semibold text-slate-700">
                        {lead.assignedSalesperson || 'Unassigned'}
                      </span>
                    </td>

                    {/* Actions Toolbar */}
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                        {/* Quick Contact buttons */}
                        {lead.phone && (
                          <button
                            onClick={() => setCallModalLead(lead)}
                            title="Execute Live Call & Prep"
                            className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {lead.phone && (
                          <button
                            onClick={() => setWhatsAppModalLead(lead)}
                            title="Execute WhatsApp Outreach"
                            className="p-1.5 text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 rounded-lg transition-colors"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          onClick={() => setMeetingModalLead(lead)}
                          title="Log Commercial Meeting"
                          className="p-1.5 text-purple-600 hover:text-purple-800 hover:bg-purple-50 rounded-lg transition-colors"
                        >
                          <Users className="w-3.5 h-3.5" />
                        </button>

                        {/* Recalculate Button */}
                        <button
                          onClick={(e) => handleRecalculate(e, lead.id)}
                          title="Recalculate Deterministic Score"
                          disabled={recalculatingId === lead.id}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-50"
                        >
                          <RotateCw className={`w-3.5 h-3.5 ${recalculatingId === lead.id ? 'animate-spin text-blue-600' : ''}`} />
                        </button>

                        {/* Manual Override (Manager/Admin only) */}
                        {isManagerOrAdmin && onManualOverrideScore && (
                          <button
                            onClick={(e) => handleOpenOverrideModal(e, lead)}
                            title="Manager Score Override"
                            className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Pitch Modal */}
                        <button
                          onClick={() => onOpenPitchModal(lead)}
                          title="Draft AI Pitch"
                          className="px-2 py-1 bg-orange-600 hover:bg-orange-700 text-white font-bold text-[11px] rounded-lg transition-colors flex items-center gap-1 shadow-xs"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Pitch</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredLeads.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-6 py-12 text-center text-slate-400">
                    <p className="text-sm font-semibold">No leads matched your sales queue filters.</p>
                    <p className="text-xs mt-1">Try resetting the district or priority filters.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Call Execution Modal */}
      <CallExecutionModal
        isOpen={!!callModalLead}
        lead={callModalLead}
        onClose={() => setCallModalLead(null)}
        onCompleteCall={handleExecuteCall}
      />

      {/* WhatsApp Execution Modal */}
      <WhatsAppExecutionModal
        isOpen={!!whatsAppModalLead}
        lead={whatsAppModalLead}
        onClose={() => setWhatsAppModalLead(null)}
        onCompleteWhatsApp={handleExecuteWhatsApp}
      />

      {/* Meeting Execution Modal */}
      <MeetingExecutionModal
        isOpen={!!meetingModalLead}
        lead={meetingModalLead}
        onClose={() => setMeetingModalLead(null)}
        onCompleteMeeting={handleExecuteMeeting}
      />

      {/* Manual Override Modal */}
      {overrideModalLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-amber-100 text-amber-800 rounded-xl flex items-center justify-center">
                  <SlidersHorizontal className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Manager Score Override</h3>
                  <p className="text-xs text-slate-500">Authorized: SALES_MANAGER / ADMIN</p>
                </div>
              </div>
              <button
                onClick={() => setOverrideModalLead(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitOverride} className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <p className="font-bold text-slate-800">{overrideModalLead.companyName}</p>
                <p className="text-slate-500 mt-0.5">
                  Calculated Deterministic Score: <strong className="text-slate-800">{overrideModalLead.calculatedScore ?? overrideModalLead.score.totalScore} / 100</strong>
                </p>
              </div>

              {overrideError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{overrideError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Adjusted Score (0 – 100)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={overrideScoreInput}
                  onChange={(e) => setOverrideScoreInput(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl font-bold focus:ring-2 focus:ring-orange-500 focus:outline-hidden"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Justification / Business Reason <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={overrideReasonInput}
                  onChange={(e) => setOverrideReasonInput(e.target.value)}
                  placeholder="State the verified ground context (e.g., Direct CEO agreement, new verified budget, political season campaign pledge)..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-hidden min-h-[90px]"
                  required
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  This override will be permanently logged in the audit trail and score history.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOverrideModalLead(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingOverride}
                  className="px-4 py-2 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-xs transition-colors disabled:opacity-50"
                >
                  {isSubmittingOverride ? 'Saving...' : 'Apply Manual Override'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
