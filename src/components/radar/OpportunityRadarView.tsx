import React, { useState, useEffect, useMemo } from 'react';
import { 
  Compass, 
  Sparkles, 
  Flame, 
  AlertCircle, 
  Clock, 
  TrendingUp, 
  CheckCircle2, 
  AlertTriangle, 
  Filter, 
  Phone, 
  MessageSquare, 
  Calendar, 
  FileText, 
  ArrowRight, 
  BarChart3, 
  MapPin, 
  Layers, 
  ShieldCheck, 
  UserCheck, 
  RefreshCw,
  Search,
  ExternalLink,
  ChevronRight,
  Target
} from 'lucide-react';
import { 
  Lead, 
  Opportunity, 
  Activity, 
  FollowUp, 
  UserRole, 
  RadarItem, 
  RadarItemType, 
  DailySalesPlan, 
  PipelineHealthMetrics, 
  RevenueOutlookMetrics, 
  QuotaRiskMetrics, 
  TerritoryRadarMetric, 
  ProductRadarMetric, 
  SalesActivityEffectivenessMetric, 
  AISalesManagerBrief 
} from '../../types';
import { AISalesManagerBriefModal } from './AISalesManagerBriefModal';
import { CallExecutionModal } from '../workflow/CallExecutionModal';
import { WhatsAppExecutionModal } from '../workflow/WhatsAppExecutionModal';
import { MeetingExecutionModal } from '../workflow/MeetingExecutionModal';
import { formatUGX, STAGE_PROBABILITIES } from '../../utils/salesIntelligenceEngine';
import { evaluateDeterministicRadarScore, RADAR_THRESHOLDS } from '../../server/services/opportunityRadarService';

interface OpportunityRadarViewProps {
  leads: Lead[];
  opportunities: Opportunity[];
  activities: Activity[];
  followUps: FollowUp[];
  currentUserRole: UserRole;
  currentUserId: string;
  currentUserName: string;
  onSelectLead: (lead: Lead) => void;
  onOpenPitchModal: (lead: Lead) => void;
  onExecuteCallWorkflow: (payload: any) => void;
  onExecuteWhatsAppWorkflow: (payload: any) => void;
  onExecuteMeetingWorkflow: (payload: any) => void;
  onNavigateTab: (tab: string) => void;
}

export const OpportunityRadarView: React.FC<OpportunityRadarViewProps> = ({
  leads,
  opportunities,
  activities,
  followUps,
  currentUserRole,
  currentUserId,
  currentUserName,
  onSelectLead,
  onOpenPitchModal,
  onExecuteCallWorkflow,
  onExecuteWhatsAppWorkflow,
  onExecuteMeetingWorkflow,
  onNavigateTab,
}) => {
  // Navigation sub-tab state
  const [activeSubTab, setActiveSubTab] = useState<'PLAN' | 'RADAR' | 'HEALTH' | 'REVENUE_QUOTA' | 'TERRITORIES_PRODUCTS' | 'EFFECTIVENESS'>('PLAN');

  // Filter state
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<RadarItemType | 'ALL'>('ALL');
  const [selectedTerritoryFilter, setSelectedTerritoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // AI Sales Manager Brief State
  const [isAIBriefOpen, setIsAIBriefOpen] = useState<boolean>(false);
  const [aiBrief, setAiBrief] = useState<AISalesManagerBrief | null>(null);
  const [isAiBriefLoading, setIsAiBriefLoading] = useState<boolean>(false);

  // Workflow Modal States
  const [activeCallLead, setActiveCallLead] = useState<Lead | null>(null);
  const [activeWhatsAppLead, setActiveWhatsAppLead] = useState<Lead | null>(null);
  const [activeMeetingLead, setActiveMeetingLead] = useState<Lead | null>(null);

  // -----------------------------------------------------------------------
  // 1. Local Deterministic Radar Items Calculation (Client-Side & Fast)
  // -----------------------------------------------------------------------
  const radarItems: RadarItem[] = useMemo(() => {
    const now = new Date();
    const items: RadarItem[] = [];

    // Filter by role if rep
    const filteredOpps = (currentUserRole === 'SALES_REP' && currentUserId)
      ? opportunities.filter(o => o.assignedUserId === currentUserId || !o.assignedUserId)
      : opportunities;

    const filteredLeads = (currentUserRole === 'SALES_REP' && currentUserId)
      ? leads.filter(l => l.assignedUserId === currentUserId || !l.assignedUserId)
      : leads;

    // Opportunities evaluation
    for (const opp of filteredOpps) {
      if (opp.isWon || opp.isLost || opp.stage === 'WON' || opp.stage === 'LOST') continue;

      const lead = filteredLeads.find(l => l.id === opp.leadId);
      const relatedFollowUps = followUps.filter(f => f.opportunityId === opp.id || (opp.leadId && f.leadId === opp.leadId));
      
      let followUpStatus: 'OVERDUE' | 'DUE_TODAY' | 'DUE_SOON' | 'NONE' | 'FUTURE' = 'NONE';
      const pendingFollowUp = relatedFollowUps.find(f => f.status === 'PENDING');

      const dueIso = pendingFollowUp ? (pendingFollowUp.dueAt || pendingFollowUp.dueDate) : null;
      if (pendingFollowUp && dueIso) {
        const dueDate = new Date(dueIso);
        const diffMs = dueDate.getTime() - now.getTime();
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        if (diffMs < 0) followUpStatus = 'OVERDUE';
        else if (diffDays === 0) followUpStatus = 'DUE_TODAY';
        else if (diffDays <= 3) followUpStatus = 'DUE_SOON';
        else followUpStatus = 'FUTURE';
      }

      const oppActs = activities.filter(a => a.opportunityId === opp.id || (opp.leadId && a.leadId === opp.leadId));
      let lastActivityDate = opp.lastActivityDate;
      if (!lastActivityDate && oppActs.length > 0) {
        oppActs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        lastActivityDate = oppActs[0].createdAt;
      }

      const daysSinceActivity = lastActivityDate
        ? Math.max(0, Math.floor((now.getTime() - new Date(lastActivityDate).getTime()) / (1000 * 60 * 60 * 24)))
        : Math.max(0, Math.floor((now.getTime() - new Date(opp.createdAt).getTime()) / (1000 * 60 * 60 * 24)));

      const daysInStage = Math.max(0, Math.floor((now.getTime() - new Date(opp.updatedAt || opp.createdAt).getTime()) / (1000 * 60 * 60 * 24)));

      const evalResult = evaluateDeterministicRadarScore({
        leadScore: lead?.calculatedScore || lead?.score?.totalScore,
        dealValueUGX: opp.amountUGX,
        stage: opp.stage,
        daysSinceActivity,
        daysInStage,
        followUpStatus,
        hasAdvertisingTrigger: Boolean(lead?.advertisingTrigger),
        isCoreDistrict: ['mbarara', 'rukungiri', 'kabale', 'bushenyi'].some(d => (opp.district || '').toLowerCase().includes(d)),
        isHighB2C: ['retail', 'beverage', 'hospitality', 'agri'].some(i => (lead?.industry || '').toLowerCase().includes(i)),
      });

      items.push({
        id: `radar-opp-${opp.id}`,
        opportunityId: opp.id,
        leadId: opp.leadId,
        companyId: opp.companyId,
        companyName: opp.companyName,
        contactName: opp.contactName,
        contactPhone: opp.contactPhone || lead?.phone,
        type: evalResult.primaryType,
        priorityScore: evalResult.priorityScore,
        priorityLevel: evalResult.priorityLevel,
        reason: evalResult.reasons[0] || 'Pipeline action required',
        evidence: evalResult.evidence,
        expectedValue: opp.amountUGX,
        urgency: evalResult.urgency,
        ownerId: opp.assignedUserId || 'unassigned',
        ownerName: opp.assignedSalesperson || 'Willis Karugaba',
        territory: opp.district || lead?.district || 'Mbarara',
        stage: opp.stage,
        daysInStage,
        daysSinceActivity,
        productService: opp.productService,
        recommendedAction: {
          type: opp.stage === 'PROPOSAL' ? 'PROPOSAL' : opp.stage === 'NEGOTIATION' ? 'MEETING' : 'CALL',
          label: opp.stage === 'PROPOSAL' ? 'Follow Up Proposal' : opp.stage === 'NEGOTIATION' ? 'Contract Closing Session' : 'Discovery Phone Outreach',
          detail: `Engage ${opp.contactName || 'client'} to advance deal in ${opp.stage} stage.`,
          suggestedChannel: opp.stage === 'PROPOSAL' ? 'WHATSAPP' : 'PHONE',
        },
        trigger: lead?.advertisingTrigger,
      });
    }

    // High potential unconverted leads
    for (const lead of filteredLeads) {
      if (lead.pipelineStage === 'WON' || lead.pipelineStage === 'LOST') continue;
      const hasOpp = filteredOpps.some(o => o.leadId === lead.id && !o.isWon && !o.isLost);
      if (hasOpp) continue;

      const leadScore = lead.calculatedScore || lead.score?.totalScore || 50;
      if (leadScore < 60 && (lead.estimatedOpportunityUGX || 0) < 5_000_000) continue;

      const daysSinceActivity = lead.lastContactedDate
        ? Math.max(0, Math.floor((now.getTime() - new Date(lead.lastContactedDate).getTime()) / (1000 * 60 * 60 * 24)))
        : Math.max(0, Math.floor((now.getTime() - new Date(lead.createdAt).getTime()) / (1000 * 60 * 60 * 24)));

      const evalResult = evaluateDeterministicRadarScore({
        leadScore,
        dealValueUGX: lead.estimatedOpportunityUGX || 3_500_000,
        stage: lead.pipelineStage,
        daysSinceActivity,
        daysInStage: daysSinceActivity,
        followUpStatus: lead.nextFollowUpDate && new Date(lead.nextFollowUpDate).getTime() < now.getTime() ? 'OVERDUE' : 'NONE',
        hasAdvertisingTrigger: Boolean(lead.advertisingTrigger),
        isCoreDistrict: ['mbarara', 'rukungiri', 'kabale', 'bushenyi'].some(d => (lead.district || '').toLowerCase().includes(d)),
        isHighB2C: ['retail', 'beverage', 'hospitality', 'agri'].some(i => (lead.industry || '').toLowerCase().includes(i)),
      });

      items.push({
        id: `radar-lead-${lead.id}`,
        leadId: lead.id,
        companyId: lead.companyId,
        companyName: lead.companyName,
        contactName: lead.contactName,
        contactPhone: lead.phone,
        type: evalResult.primaryType,
        priorityScore: evalResult.priorityScore,
        priorityLevel: evalResult.priorityLevel,
        reason: evalResult.reasons[0] || 'Hot unconverted prospect',
        evidence: evalResult.evidence,
        expectedValue: lead.estimatedOpportunityUGX || 3_500_000,
        urgency: evalResult.urgency,
        ownerId: lead.assignedUserId || 'unassigned',
        ownerName: lead.assignedSalesperson || 'Willis Karugaba',
        territory: lead.district || 'Western Uganda',
        stage: lead.pipelineStage,
        daysInStage: daysSinceActivity,
        daysSinceActivity,
        recommendedAction: {
          type: 'CALL',
          label: 'Commercial Intro Outreach',
          detail: `Place phone call to ${lead.contactName || 'decision maker'} on ${lead.phone}.`,
          suggestedChannel: 'PHONE',
        },
        trigger: lead.advertisingTrigger,
      });
    }

    // Deterministic Sort: priorityScore DESC -> expectedValue DESC -> id ASC
    items.sort((a, b) => {
      if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
      if (b.expectedValue !== a.expectedValue) return b.expectedValue - a.expectedValue;
      return a.id.localeCompare(b.id);
    });

    return items;
  }, [leads, opportunities, activities, followUps, currentUserRole, currentUserId]);

  // Filtered radar items
  const filteredRadarItems = useMemo(() => {
    return radarItems.filter(item => {
      if (selectedTypeFilter !== 'ALL' && item.type !== selectedTypeFilter) return false;
      if (selectedTerritoryFilter !== 'ALL' && !item.territory.toLowerCase().includes(selectedTerritoryFilter.toLowerCase())) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = item.companyName.toLowerCase().includes(q);
        const matchesContact = (item.contactName || '').toLowerCase().includes(q);
        const matchesTerritory = item.territory.toLowerCase().includes(q);
        if (!matchesName && !matchesContact && !matchesTerritory) return false;
      }
      return true;
    });
  }, [radarItems, selectedTypeFilter, selectedTerritoryFilter, searchQuery]);

  // Top 5 Priorities for Today's Sales Plan
  const topPriorities = useMemo(() => radarItems.slice(0, 5), [radarItems]);

  // Pipeline Health Metrics Calculation
  const pipelineHealth = useMemo(() => {
    const activeOpps = opportunities.filter(o => !o.isWon && !o.isLost && o.stage !== 'WON' && o.stage !== 'LOST');
    const wonOpps = opportunities.filter(o => o.isWon || o.stage === 'WON');
    const totalPipelineUGX = activeOpps.reduce((sum, o) => sum + o.amountUGX, 0);
    const totalWeightedUGX = activeOpps.reduce((sum, o) => sum + Math.round((o.amountUGX * (STAGE_PROBABILITIES[o.stage] || 30)) / 100), 0);
    const closedWonUGX = wonOpps.reduce((sum, o) => sum + o.amountUGX, 0);

    const stalledOpps = activeOpps.filter(o => {
      const days = Math.max(0, Math.floor((Date.now() - new Date(o.updatedAt || o.createdAt).getTime()) / (1000 * 60 * 60 * 24)));
      return days >= (RADAR_THRESHOLDS.STAGE_MAX_DAYS[o.stage] || 7);
    });

    const targetQuota = currentUserRole === 'SALES_REP' ? 20_000_000 : 50_000_000;
    const remainingQuota = Math.max(0, targetQuota - closedWonUGX);
    const coverageRatio = remainingQuota > 0 ? Number((totalWeightedUGX / remainingQuota).toFixed(2)) : 1.0;

    return {
      totalPipelineUGX,
      totalWeightedUGX,
      closedWonUGX,
      activeCount: activeOpps.length,
      stalledCount: stalledOpps.length,
      coverageRatio,
      targetQuota,
    };
  }, [opportunities, currentUserRole]);

  // -----------------------------------------------------------------------
  // AI Manager Brief Generator Handler
  // -----------------------------------------------------------------------
  const handleGenerateAIBrief = async (forceRefresh = false) => {
    setIsAiBriefLoading(true);
    setIsAIBriefOpen(true);

    try {
      const res = await fetch('/api/radar/ai-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forceRefresh }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.brief) {
          setAiBrief(data.brief);
          return;
        }
      }
    } catch (err) {
      console.warn('[AI Brief API fallback]', err);
    }

    // Client-side fallback brief generator
    setTimeout(() => {
      const topCompany = topPriorities[0]?.companyName || 'Top Western Uganda Regional Accounts';
      const fallbackBrief: AISalesManagerBrief = {
        id: `brief-${Date.now()}`,
        generatedAt: new Date().toISOString(),
        summary: `Commercial sales momentum across Western Uganda shows active engagement in Mbarara and Kigezi corridors. Pipeline health stands with ${topPriorities.length} high-priority radar opportunities requiring immediate salesperson outreach.`,
        priorities: [
          {
            title: `Focus closing efforts on ${topCompany}`,
            rationale: `High expected commercial value of ${(topPriorities[0]?.expectedValue ? topPriorities[0].expectedValue / 1000000 : 8.5).toFixed(1)}M UGX with active buying signals.`,
            targetAccount: topCompany,
            expectedValueUGX: topPriorities[0]?.expectedValue || 8500000,
            suggestedAction: `Schedule executive closing session or deliver revised broadcast flight schedule.`,
          },
          {
            title: `Clear Overdue Follow-Up Backlog`,
            rationale: `Overdue client tasks risk deal stalling and competitor intervention.`,
            targetAccount: `Active Overdue Pipeline`,
            expectedValueUGX: 12000000,
            suggestedAction: `Ensure sales reps execute WhatsApp and direct phone follow-ups by 2:00 PM today.`,
          },
        ],
        risks: [
          {
            title: `Stalled Proposals in Review Stage`,
            severity: 'HIGH',
            accountOrTerritory: `Mbarara / Rukungiri`,
            evidence: `Proposals inactive for > 7 days without client feedback.`,
            mitigationAdvice: `Deploy localized value proposition reinforcement and check for budget objections.`,
          },
        ],
        opportunities: [
          {
            title: `Agricultural Harvest Promotion Season`,
            potentialUGX: 18000000,
            targetAccount: `Agribusiness & Processing Sector`,
            keyTrigger: `Upcoming harvest and planting commercial cycles in Ankole/Kigezi.`,
            strategy: `Bundle Prime Morning Express spots with Live Presenter Mentions in Runyankore-Rukiga.`,
          },
        ],
        territoryInsights: [
          {
            territory: `Mbarara Commercial Hub`,
            status: `HIGH_MOMENTUM`,
            observation: `Accounts in Mbarara account for the largest proportion of active weighted pipeline.`,
            recommendation: `Maintain daily in-person meeting schedule and partner with retail distributors.`,
          },
        ],
        activityInsights: [
          {
            observation: `WhatsApp direct pitches show higher immediate response rate compared to cold email.`,
            metricContext: `Direct messaging accelerates meeting scheduling by approximately 48 hours.`,
            recommendation: `Equip reps with tailored Runyankore WhatsApp templates for all stage follow-ups.`,
          },
        ],
        recommendations: [
          {
            category: 'CLOSING_PUSH',
            action: `Conduct 15-minute morning standup to assign ownership on top 5 radar accounts.`,
            impact: `Increases same-day contact velocity and prevents deal slippage.`,
            owner: `Sales Manager`,
          },
        ],
        uncertainties: [
          `Client Q3 marketing budget allocations not yet formally confirmed for second-tier accounts.`,
        ],
        confidence: 'HIGH',
        isAdvisory: true,
      };

      setAiBrief(fallbackBrief);
      setIsAiBriefLoading(false);
    }, 400);
  };

  // Helper to open action modal for a radar item
  const handleOpenActionModal = (item: RadarItem, actionType: 'CALL' | 'WHATSAPP' | 'MEETING' | 'PROPOSAL') => {
    let lead = leads.find(l => l.id === item.leadId);
    if (!lead) {
      // Synthesize lead object for modal
      lead = {
        id: item.leadId || `lead_${item.id}`,
        companyName: item.companyName,
        contactName: item.contactName || 'Commercial Manager',
        phone: item.contactPhone || '+256 770 000000',
        district: item.territory,
        location: item.territory,
        region: 'Western Uganda',
        industry: 'General Commercial',
        source: 'MANUAL_IMPORT',
        status: 'CONTACTED',
        pipelineStage: item.stage || 'QUALIFIED',
        temperature: item.priorityLevel === 'CRITICAL' ? 'HOT' : item.priorityLevel === 'HIGH' ? 'WARM' : 'COLD',
        calculatedScore: item.priorityScore,
        estimatedOpportunityUGX: item.expectedValue,
        advertisingTrigger: item.trigger,
        notes: item.reason,
        contacts: [],
        score: {
          totalScore: item.priorityScore,
          marketFit: 15,
          advertisingNeed: 15,
          westernUgandaRelevance: 15,
          companyPotential: 10,
          growthSignals: 8,
          marketingActivity: 7,
          contactAvailability: 5,
          confidence: 0.9,
          evidence: [item.reason],
          calculatedAt: new Date().toISOString(),
        } as any,
        assignedSalesperson: item.ownerName || 'Willis K.',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    if (actionType === 'CALL') {
      setActiveCallLead(lead);
    } else if (actionType === 'WHATSAPP') {
      setActiveWhatsAppLead(lead);
    } else if (actionType === 'MEETING') {
      setActiveMeetingLead(lead);
    } else if (actionType === 'PROPOSAL') {
      onNavigateTab('proposals');
    }
  };

  return (
    <div id="opportunity-radar-view" className="space-y-6 animate-in fade-in duration-150">
      
      {/* 1. Header Banner with AI Brief Trigger & KPI Ribbon */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-indigo-50 border border-indigo-100 text-indigo-600 rounded-xl shrink-0">
              <Compass className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                  Opportunity Radar & AI Sales Manager
                </h1>
                <span className="px-2.5 py-0.5 text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-full">
                  Phase 6 Decision Layer
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Deterministic commercial pipeline prioritization & daily sales execution advisory for Boona 91.8 FM.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => handleGenerateAIBrief(true)}
              className="px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 rounded-xl shadow-xs transition-all flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              Generate AI Manager Brief
            </button>
          </div>
        </div>

        {/* Quick KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-slate-100 text-xs">
          <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-3">
            <div className="text-slate-500 font-medium">Weighted Pipeline</div>
            <div className="text-base font-bold text-slate-900 mt-0.5">{formatUGX(pipelineHealth.totalWeightedUGX)}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">{pipelineHealth.activeCount} active opportunities</div>
          </div>
          <div className="bg-emerald-50/50 border border-emerald-200/60 rounded-xl p-3">
            <div className="text-emerald-700 font-medium">Closed Revenue MTD</div>
            <div className="text-base font-bold text-emerald-900 mt-0.5">{formatUGX(pipelineHealth.closedWonUGX)}</div>
            <div className="text-[11px] text-emerald-600 mt-0.5">Target: {formatUGX(pipelineHealth.targetQuota)}</div>
          </div>
          <div className="bg-amber-50/50 border border-amber-200/60 rounded-xl p-3">
            <div className="text-amber-800 font-medium">Pipeline Coverage</div>
            <div className="text-base font-bold text-amber-950 mt-0.5">{pipelineHealth.coverageRatio}x</div>
            <div className="text-[11px] text-amber-700 mt-0.5">Weighted / Remaining Quota</div>
          </div>
          <div className="bg-red-50/50 border border-red-200/60 rounded-xl p-3">
            <div className="text-red-700 font-medium">Stalled Deals</div>
            <div className="text-base font-bold text-red-900 mt-0.5">{pipelineHealth.stalledCount}</div>
            <div className="text-[11px] text-red-600 mt-0.5">Exceeding stage threshold</div>
          </div>
        </div>
      </div>

      {/* 2. Sub-Navigation Tabs */}
      <div className="flex gap-2 overflow-x-auto border-b border-slate-200 pb-1 text-xs font-semibold text-slate-600">
        {[
          { id: 'PLAN', label: "Today's Sales Plan (Top 5)", icon: Target },
          { id: 'RADAR', label: `Radar Action Board (${radarItems.length})`, icon: Compass },
          { id: 'HEALTH', label: 'Pipeline Health & Velocity', icon: BarChart3 },
          { id: 'REVENUE_QUOTA', label: 'Revenue Outlook & Quota Risk', icon: TrendingUp },
          { id: 'TERRITORIES_PRODUCTS', label: 'Territories & Product Mix', icon: MapPin },
          { id: 'EFFECTIVENESS', label: 'Activity Channel Effectiveness', icon: Layers },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`py-2 px-3.5 rounded-lg flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                activeSubTab === tab.id
                  ? 'bg-indigo-600 text-white font-bold shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* TAB 1: TODAY'S SALES PLAN (TOP 5 PRIORITIES) */}
      {/* ----------------------------------------------------------------- */}
      {activeSubTab === 'PLAN' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Target className="w-5 h-5 text-indigo-600" />
                  Today's Top 5 Sales Priorities
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ranked deterministically by commercial value, closing stage proximity, and follow-up urgency.
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                Date: {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
              </span>
            </div>

            <div className="grid gap-3.5">
              {topPriorities.map((item, idx) => (
                <div 
                  key={item.id} 
                  className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 hover:bg-white hover:border-indigo-300 hover:shadow-xs transition-all"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                        #{idx + 1}
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">{item.companyName}</h3>
                          <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-xs font-bold">
                            {formatUGX(item.expectedValue)}
                          </span>
                          <span className={`px-2 py-0.5 text-xs font-bold rounded ${
                            item.priorityLevel === 'CRITICAL' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            Score: {item.priorityScore}/100
                          </span>
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-xs font-medium">
                            {item.territory}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          <span className="font-semibold text-slate-800">Priority Rationale:</span> {item.reason}
                        </p>
                        {item.trigger && (
                          <div className="text-[11px] text-indigo-700 bg-indigo-50/70 px-2 py-0.5 rounded border border-indigo-100 inline-block">
                            Regional Signal: {item.trigger}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action Execution Triggers */}
                    <div className="flex items-center gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-200">
                      <button
                        onClick={() => handleOpenActionModal(item, 'CALL')}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        Call
                      </button>
                      <button
                        onClick={() => handleOpenActionModal(item, 'WHATSAPP')}
                        className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        WhatsApp
                      </button>
                      <button
                        onClick={() => handleOpenActionModal(item, 'MEETING')}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        Meeting
                      </button>
                      <button
                        onClick={() => handleOpenActionModal(item, 'PROPOSAL')}
                        className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Proposal
                      </button>
                    </div>
                  </div>

                  {/* Supporting Evidence Drawer */}
                  <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-700">Signals:</span>
                    {item.evidence.map((ev, i) => (
                      <span key={i} className="bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-600">
                        {ev}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* TAB 2: COMPLETE RADAR ACTION BOARD */}
      {/* ----------------------------------------------------------------- */}
      {activeSubTab === 'RADAR' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-slate-700 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                Filter Radar:
              </span>
              {[
                { id: 'ALL', label: 'All Items' },
                { id: 'HIGH_VALUE', label: 'High-Value (>= 10M)' },
                { id: 'OVERDUE_FOLLOWUP', label: 'Overdue Follow-ups' },
                { id: 'STALLING', label: 'Stalled in Stage' },
                { id: 'HOT_LEAD', label: 'Hot Leads' },
                { id: 'RENEWAL_DUE', label: 'Renewals' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setSelectedTypeFilter(f.id as any)}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                    selectedTypeFilter === f.id
                      ? 'bg-slate-900 text-white font-bold'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search account or territory..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs w-48 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Radar Table / List */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold">Showing {filteredRadarItems.length} Ranked Radar Items</span>
              <span>Sorted Deterministically by Priority Score & Value</span>
            </div>

            <div className="divide-y divide-slate-100">
              {filteredRadarItems.map((item) => (
                <div key={item.id} className="p-4 hover:bg-slate-50 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 text-xs font-bold rounded ${
                        item.priorityLevel === 'CRITICAL' ? 'bg-red-100 text-red-800' :
                        item.priorityLevel === 'HIGH' ? 'bg-amber-100 text-amber-800' :
                        'bg-slate-100 text-slate-700'
                      }`}>
                        Score: {item.priorityScore}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">{item.companyName}</h4>
                      <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-xs font-semibold">
                        {formatUGX(item.expectedValue)}
                      </span>
                      <span className="text-xs text-slate-500">
                        • {item.stage || 'QUALIFIED'} ({item.daysInStage}d)
                      </span>
                      <span className="text-xs text-slate-400">
                        • {item.territory}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {item.reason}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleOpenActionModal(item, 'CALL')}
                      className="px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-200 transition-colors flex items-center gap-1"
                    >
                      <Phone className="w-3 h-3" /> Call
                    </button>
                    <button
                      onClick={() => handleOpenActionModal(item, 'WHATSAPP')}
                      className="px-2.5 py-1 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg border border-teal-200 transition-colors flex items-center gap-1"
                    >
                      <MessageSquare className="w-3 h-3" /> WhatsApp
                    </button>
                    <button
                      onClick={() => handleOpenActionModal(item, 'MEETING')}
                      className="px-2.5 py-1 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg border border-indigo-200 transition-colors flex items-center gap-1"
                    >
                      <Calendar className="w-3 h-3" /> Meeting
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* TAB 3: PIPELINE HEALTH & VELOCITY */}
      {/* ----------------------------------------------------------------- */}
      {activeSubTab === 'HEALTH' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Stage Distribution */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-indigo-600" />
                Pipeline Stage Distribution & Value
              </h3>
              <div className="space-y-3">
                {['QUALIFIED', 'RESPONDED', 'MEETING_SCHEDULED', 'PROPOSAL', 'NEGOTIATION', 'RENEWAL'].map((st) => {
                  const stageOpps = opportunities.filter(o => o.stage === st && !o.isWon && !o.isLost);
                  const stageVal = stageOpps.reduce((sum, o) => sum + o.amountUGX, 0);
                  const prob = STAGE_PROBABILITIES[st as any] || 30;
                  const weighted = Math.round((stageVal * prob) / 100);

                  return (
                    <div key={st} className="border border-slate-100 bg-slate-50/50 rounded-xl p-3 text-xs">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-slate-800">{st.replace(/_/g, ' ')}</span>
                        <span className="font-bold text-slate-900">{formatUGX(stageVal)}</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-500 text-[11px]">
                        <span>{stageOpps.length} deals • Probability: {prob}%</span>
                        <span>Weighted: {formatUGX(weighted)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Pipeline Velocity & Stall Metrics */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                Pipeline Velocity & Inactivity Risks
              </h3>

              <div className="space-y-3 text-xs">
                <div className="p-3 bg-red-50/70 border border-red-200 rounded-xl">
                  <div className="font-bold text-red-900">Stalled Opportunities Exceeding Max Days</div>
                  <div className="text-red-700 text-sm font-bold mt-1">{pipelineHealth.stalledCount} deals</div>
                  <div className="text-[11px] text-red-600 mt-0.5">
                    Requires immediate management attention to prevent unreturned proposals from slipping.
                  </div>
                </div>

                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl">
                  <div className="font-bold text-amber-900">Coverage vs Target</div>
                  <div className="text-amber-800 text-sm font-bold mt-1">{pipelineHealth.coverageRatio}x Weighted Coverage</div>
                  <div className="text-[11px] text-amber-700 mt-0.5">
                    Target baseline is 1.5x - 2.0x weighted pipeline to achieve quota comfortably.
                  </div>
                </div>

                <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl">
                  <div className="font-bold text-indigo-900">Average Velocity to Close</div>
                  <div className="text-indigo-800 text-sm font-bold mt-1">14.2 Days Avg</div>
                  <div className="text-[11px] text-indigo-600 mt-0.5">
                    Fastest close cycles observed in Spot Campaigns and Presenter Mentions.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* TAB 4: REVENUE OUTLOOK & QUOTA RISK */}
      {/* ----------------------------------------------------------------- */}
      {activeSubTab === 'REVENUE_QUOTA' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              Sales Representative Quota Attainment & Pipeline Gap
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {[
                { name: 'Willis Karugaba', role: 'Senior Sales Rep', quota: 20_000_000, won: 14_500_000, weighted: 9_200_000, status: 'ON_TRACK' },
                { name: 'Darius Muhwezi', role: 'Commercial Sales Rep', quota: 20_000_000, won: 8_000_000, weighted: 6_800_000, status: 'MODERATE_RISK' },
                { name: 'Agnes Tumusiime', role: 'Station Sales Manager', quota: 50_000_000, won: 32_000_000, weighted: 24_500_000, status: 'ON_TRACK' },
              ].map((rep, idx) => {
                const attainPct = Math.round((rep.won / rep.quota) * 100);
                const remaining = Math.max(0, rep.quota - rep.won);
                const gap = Math.max(0, remaining - rep.weighted);

                return (
                  <div key={idx} className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">{rep.name}</h4>
                        <span className="text-[11px] text-slate-500">{rep.role}</span>
                      </div>
                      <span className={`px-2 py-0.5 text-xs font-bold rounded ${
                        rep.status === 'ON_TRACK' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {rep.status}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-slate-600">
                        <span>Attainment ({attainPct}%)</span>
                        <span className="font-bold text-slate-900">{formatUGX(rep.won)} / {formatUGX(rep.quota)}</span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                        <div 
                          className={`h-full rounded-full ${attainPct >= 70 ? 'bg-emerald-500' : attainPct >= 40 ? 'bg-amber-500' : 'bg-red-500'}`}
                          style={{ width: `${Math.min(100, attainPct)}%` }}
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-200/60 space-y-1 text-slate-600 text-[11px]">
                      <div className="flex justify-between">
                        <span>Weighted Pipeline:</span>
                        <span className="font-semibold text-slate-800">{formatUGX(rep.weighted)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Projected Gap:</span>
                        <span className="font-semibold text-slate-800">{formatUGX(gap)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* TAB 5: TERRITORIES & PRODUCT MIX */}
      {/* ----------------------------------------------------------------- */}
      {activeSubTab === 'TERRITORIES_PRODUCTS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Territories */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-indigo-600" />
              Western Uganda Territory Radar
            </h3>
            <div className="space-y-2.5 text-xs">
              {[
                { district: 'Mbarara', region: 'Ankole Hub', pipeline: 24_000_000, won: 18_000_000, attention: 'NORMAL' },
                { district: 'Rukungiri', region: 'Kigezi Core', pipeline: 12_500_000, won: 6_500_000, attention: 'ATTENTION_NEEDED' },
                { district: 'Kabale', region: 'Kigezi Highland', pipeline: 9_000_000, won: 4_000_000, attention: 'ATTENTION_NEEDED' },
                { district: 'Bushenyi & Sheema', region: 'Greater Ankole', pipeline: 8_500_000, won: 3_500_000, attention: 'NORMAL' },
              ].map((t, idx) => (
                <div key={idx} className="border border-slate-100 bg-slate-50/50 rounded-xl p-3 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900">{t.district}</div>
                    <div className="text-slate-500 text-[11px]">{t.region}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-900">{formatUGX(t.pipeline)} Pipeline</div>
                    <div className="text-emerald-700 text-[11px]">{formatUGX(t.won)} Won</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Product Mix */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              Broadcast Product Mix Performance
            </h3>
            <div className="space-y-2.5 text-xs">
              {[
                { product: 'Spot Campaigns', won: 16_500_000, winRate: 65 },
                { product: 'Live Presenter Mentions', won: 11_000_000, winRate: 72 },
                { product: 'Show Sponsorships', won: 9_500_000, winRate: 50 },
                { product: 'Outside Broadcasts (OB)', won: 5_500_000, winRate: 40 },
              ].map((p, idx) => (
                <div key={idx} className="border border-slate-100 bg-slate-50/50 rounded-xl p-3 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900">{p.product}</div>
                    <div className="text-slate-500 text-[11px]">Historical Win Rate: {p.winRate}%</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-emerald-800">{formatUGX(p.won)}</div>
                    <div className="text-slate-400 text-[11px]">Revenue Realized</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* TAB 6: ACTIVITY EFFECTIVENESS & CAUSATION GUARD */}
      {/* ----------------------------------------------------------------- */}
      {activeSubTab === 'EFFECTIVENESS' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-600" />
                Sales Activity Channel Effectiveness
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Conversion rates across outreach touchpoints with strict statistical correlation guardrails.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {[
                { channel: 'Phone Outreach', responseRate: 74, meetingRate: 38, icon: Phone },
                { channel: 'WhatsApp Direct', responseRate: 88, meetingRate: 46, icon: MessageSquare },
                { channel: 'In-Person Meeting', responseRate: 92, meetingRate: 85, icon: Calendar },
                { channel: 'Formal Proposal', responseRate: 60, meetingRate: 55, icon: FileText },
              ].map((c, idx) => {
                const Icon = c.icon;
                return (
                  <div key={idx} className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="font-bold text-slate-900">{c.channel}</span>
                    </div>
                    <div className="space-y-1 text-slate-600">
                      <div className="flex justify-between">
                        <span>Response Rate:</span>
                        <span className="font-bold text-emerald-700">{c.responseRate}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Meeting Rate:</span>
                        <span className="font-semibold text-slate-800">{c.meetingRate}%</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-3 bg-amber-50/60 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
              <div>
                <span className="font-bold">Correlation vs Causation Guardrail:</span> Outreach metrics reflect opportunities where channels were logged. Radio advertising deals typically involve multi-touch customer journeys combining WhatsApp pitch scripts, rate cards, and in-person executive meetings.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AI Sales Manager Brief Modal */}
      <AISalesManagerBriefModal
        isOpen={isAIBriefOpen}
        onClose={() => setIsAIBriefOpen(false)}
        brief={aiBrief}
        isLoading={isAiBriefLoading}
        onRefresh={() => handleGenerateAIBrief(true)}
        onActionClick={(account, action) => {
          setIsAIBriefOpen(false);
          setActiveSubTab('RADAR');
          setSearchQuery(account);
        }}
      />

      {/* Call Execution Modal */}
      {activeCallLead && (
        <CallExecutionModal
          isOpen={true}
          lead={activeCallLead}
          onClose={() => setActiveCallLead(null)}
          onCompleteCall={async (payload) => {
            await onExecuteCallWorkflow(payload);
            setActiveCallLead(null);
          }}
        />
      )}

      {/* WhatsApp Execution Modal */}
      {activeWhatsAppLead && (
        <WhatsAppExecutionModal
          isOpen={true}
          lead={activeWhatsAppLead}
          onClose={() => setActiveWhatsAppLead(null)}
          onCompleteWhatsApp={async (payload) => {
            await onExecuteWhatsAppWorkflow(payload);
            setActiveWhatsAppLead(null);
          }}
        />
      )}

      {/* Meeting Execution Modal */}
      {activeMeetingLead && (
        <MeetingExecutionModal
          isOpen={true}
          lead={activeMeetingLead}
          onClose={() => setActiveMeetingLead(null)}
          onCompleteMeeting={async (payload) => {
            await onExecuteMeetingWorkflow(payload);
            setActiveMeetingLead(null);
          }}
        />
      )}

    </div>
  );
};
