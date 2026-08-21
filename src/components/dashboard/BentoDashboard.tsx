import React, { useState, useMemo } from 'react';
import { 
  Sparkles, 
  ArrowUpRight, 
  Clock, 
  TrendingUp, 
  Users, 
  ChevronRight,
  Send,
  Zap,
  Flame,
  ThermometerSun,
  Snowflake,
  AlertCircle,
  CheckCircle2,
  ListOrdered,
  DollarSign,
  Trophy,
  Target,
  BarChart3,
  PieChart,
  MapPin,
  Radio,
  ArrowDownRight,
  UserCheck,
  Percent,
  Calendar,
  Layers
} from 'lucide-react';
import { Lead, FollowUp, ActiveTab, LeadTemperature, SalesPriority, Opportunity, SalesIntelligenceMetrics } from '../../types';
import { STAGE_PROBABILITIES, formatUGX, STANDARD_LOSS_REASONS, STANDARD_PRODUCT_SERVICES } from '../../utils/salesIntelligenceEngine';

interface BentoDashboardProps {
  leads: Lead[];
  opportunities?: Opportunity[];
  followUps: FollowUp[];
  onSelectLead: (lead: Lead) => void;
  onOpenPitchModal: (lead: Lead) => void;
  onNavigateTab: (tab: ActiveTab) => void;
}

export const BentoDashboard: React.FC<BentoDashboardProps> = ({
  leads,
  opportunities = [],
  followUps,
  onSelectLead,
  onOpenPitchModal,
  onNavigateTab
}) => {
  const [activeIntelTab, setActiveIntelTab] = useState<'OVERVIEW' | 'FUNNEL' | 'TERRITORY' | 'LEADERBOARD' | 'PRODUCTS' | 'LOSSES'>('OVERVIEW');

  const totalLeads = leads.length;
  const qualifiedLeads = leads.filter(l => l.pipelineStage !== 'NEW' && l.pipelineStage !== 'LOST').length;
  const avgScore = totalLeads > 0 
    ? Math.round(leads.reduce((acc, l) => acc + l.score.totalScore, 0) / totalLeads)
    : 0;

  // Temperature Bands (Strict 3-Tier)
  const hotCount = leads.filter(l => l.temperature === 'HOT' || l.score.totalScore >= 80).length;
  const warmCount = leads.filter(l => (l.temperature === 'WARM') || (l.score.totalScore >= 60 && l.score.totalScore < 80)).length;
  const coldCount = leads.filter(l => (l.temperature === 'COLD') || l.score.totalScore < 60).length;

  // Sales Priority Bands
  const highPriorityCount = leads.filter(l => l.salesPriority === 'HIGH').length;
  const mediumPriorityCount = leads.filter(l => l.salesPriority === 'MEDIUM').length;
  const lowPriorityCount = leads.filter(l => l.salesPriority === 'LOW' || !l.salesPriority).length;

  // Operational metrics
  const unassignedCount = leads.filter(l => !l.assignedUserId || l.assignedSalesperson === 'Unassigned').length;
  const pendingFollowUps = followUps.filter(f => f.status === 'PENDING');
  const now = new Date();
  const followUpRequiredCount = leads.filter(l => {
    if (l.nextFollowUpDate) {
      const d = new Date(l.nextFollowUpDate);
      return d.getTime() <= now.getTime() + (24 * 60 * 60 * 1000);
    }
    return l.pipelineStage === 'NEW' || l.pipelineStage === 'CONTACTED';
  }).length;

  // Commercial Opportunities Aggregates
  const normalizedOpps: Opportunity[] = useMemo(() => {
    if (opportunities && opportunities.length > 0) return opportunities;
    return leads.map((l) => ({
      id: `opp_${l.id}`,
      leadId: l.id,
      companyId: l.companyId,
      companyName: l.companyName,
      contactName: l.contactName,
      district: l.district,
      title: `${l.industry || 'Radio'} Campaign - ${l.companyName}`,
      productService: 'SPOT_CAMPAIGN',
      amountUGX: l.estimatedOpportunityUGX || 3500000,
      probability: STAGE_PROBABILITIES[l.pipelineStage] ?? 20,
      stage: l.pipelineStage,
      isWon: l.pipelineStage === 'WON',
      isLost: l.pipelineStage === 'LOST',
      lossReason: l.lossReason,
      assignedUserId: l.assignedUserId,
      assignedSalesperson: l.assignedSalesperson || 'Willis K.',
      leadTemperature: l.temperature,
      leadPriority: l.salesPriority,
      priorityScore: l.priorityScore || l.score?.totalScore || 70,
      createdAt: l.createdAt,
      updatedAt: l.updatedAt,
    }));
  }, [opportunities, leads]);

  const openOpps = normalizedOpps.filter((o) => o.stage !== 'WON' && o.stage !== 'LOST');
  const wonOpps = normalizedOpps.filter((o) => o.stage === 'WON' || o.isWon);
  const lostOpps = normalizedOpps.filter((o) => o.stage === 'LOST' || o.isLost);

  const totalPipelineUGX = openOpps.reduce((sum, o) => sum + o.amountUGX, 0);
  const totalWeightedUGX = openOpps.reduce((sum, o) => sum + (o.weightedValueUGX || Math.round((o.amountUGX * o.probability) / 100)), 0);
  const totalWonUGX = wonOpps.reduce((sum, o) => sum + o.amountUGX, 0);
  const monthlyTargetUGX = 50000000; // UGX 50M quota
  const quotaAttainmentPct = Math.round((totalWonUGX / monthlyTargetUGX) * 100);

  const totalClosed = wonOpps.length + lostOpps.length;
  const winRatePct = totalClosed > 0 ? Math.round((wonOpps.length / totalClosed) * 100) : 0;
  const avgDealSizeUGX = wonOpps.length > 0 ? Math.round(totalWonUGX / wonOpps.length) : 0;

  // Western Uganda Territory Distribution
  const territoryDistricts = ['Mbarara', 'Bushenyi', 'Kabale', 'Rukungiri', 'Kasese', 'Ntungamo', 'Sheema'];
  const districtPerformance = useMemo(() => {
    return territoryDistricts.map((district) => {
      const dLeads = leads.filter((l) => l.district?.toLowerCase() === district.toLowerCase());
      const dOpps = normalizedOpps.filter((o) => o.district?.toLowerCase() === district.toLowerCase());
      const dWon = dOpps.filter((o) => o.stage === 'WON' || o.isWon);
      const dOpen = dOpps.filter((o) => o.stage !== 'WON' && o.stage !== 'LOST');

      const wonVal = dWon.reduce((s, o) => s + o.amountUGX, 0);
      const openVal = dOpen.reduce((s, o) => s + o.amountUGX, 0);

      return {
        district,
        leadCount: dLeads.length,
        oppCount: dOpps.length,
        wonRevenue: wonVal,
        openPipeline: openVal,
        wonCount: dWon.length,
      };
    }).sort((a, b) => b.wonRevenue - a.wonRevenue);
  }, [leads, normalizedOpps]);

  // Conversion Funnel Data
  const funnelStages: { stage: string; label: string; count: number; valueUGX: number; color: string }[] = useMemo(() => {
    const stageDefs = [
      { key: 'QUALIFIED', label: '1. Qualified Leads', color: 'bg-blue-500' },
      { key: 'CONTACTED', label: '2. Contacted', color: 'bg-indigo-500' },
      { key: 'RESPONDED', label: '3. Engaged / Replied', color: 'bg-cyan-500' },
      { key: 'MEETING', label: '4. Meeting / Pitch', color: 'bg-purple-500' },
      { key: 'PROPOSAL', label: '5. Proposal Sent', color: 'bg-amber-500' },
      { key: 'NEGOTIATION', label: '6. Negotiation', color: 'bg-orange-500' },
      { key: 'WON', label: '7. Closed Won', color: 'bg-emerald-500' },
    ];

    return stageDefs.map((def) => {
      const matches = normalizedOpps.filter((o) => {
        if (def.key === 'RESPONDED') return o.stage === 'RESPONDED' || o.stage === 'ENGAGED';
        if (def.key === 'MEETING') return o.stage === 'MEETING' || o.stage === 'MEETING_SCHEDULED' || o.stage === 'MEETING_COMPLETED';
        if (def.key === 'PROPOSAL') return o.stage === 'PROPOSAL' || o.stage === 'PROPOSAL_SENT';
        return o.stage === def.key;
      });

      return {
        stage: def.key,
        label: def.label,
        count: matches.length,
        valueUGX: matches.reduce((s, o) => s + o.amountUGX, 0),
        color: def.color,
      };
    });
  }, [normalizedOpps]);

  // Rep Sales Performance
  const repLeaderboard = useMemo(() => {
    const reps = [
      { name: 'Willis K.', quota: 25000000 },
      { name: 'Sarah N.', quota: 35000000 },
      { name: 'Darius M.', quota: 20000000 },
    ];

    return reps.map((rep) => {
      const rOpps = normalizedOpps.filter((o) => o.assignedSalesperson.includes(rep.name.split(' ')[0]));
      const rWon = rOpps.filter((o) => o.stage === 'WON' || o.isWon);
      const rOpen = rOpps.filter((o) => o.stage !== 'WON' && o.stage !== 'LOST');
      const rLost = rOpps.filter((o) => o.stage === 'LOST' || o.isLost);

      const wonUGX = rWon.reduce((s, o) => s + o.amountUGX, 0);
      const openUGX = rOpen.reduce((s, o) => s + o.amountUGX, 0);
      const attainment = Math.round((wonUGX / rep.quota) * 100);
      const totalCl = rWon.length + rLost.length;
      const winRate = totalCl > 0 ? Math.round((rWon.length / totalCl) * 100) : 0;

      return {
        name: rep.name,
        quota: rep.quota,
        wonRevenue: wonUGX,
        openPipeline: openUGX,
        attainment,
        winRate,
        wonCount: rWon.length,
        openCount: rOpen.length,
      };
    }).sort((a, b) => b.wonRevenue - a.wonRevenue);
  }, [normalizedOpps]);

  const hotLeads = [...leads]
    .sort((a, b) => (b.priorityScore || b.score.totalScore) - (a.priorityScore || a.score.totalScore))
    .slice(0, 5);

  const getTemperatureBadge = (temp: LeadTemperature, score: number) => {
    if (temp === 'HOT' || score >= 80) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-rose-100 text-rose-700 px-2 py-0.5 rounded-md">
          <Flame className="w-3 h-3 fill-rose-500 text-rose-500" />
          HOT ({score})
        </span>
      );
    }
    if (temp === 'WARM' || (score >= 60 && score < 80)) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md">
          <ThermometerSun className="w-3 h-3 text-amber-600" />
          WARM ({score})
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">
        <Snowflake className="w-3 h-3 text-slate-400" />
        COLD ({score})
      </span>
    );
  };

  const getPriorityBadge = (priority?: SalesPriority) => {
    switch (priority) {
      case 'HIGH':
        return <span className="px-2 py-0.5 text-[10px] font-bold bg-rose-600 text-white rounded-md">HIGH PRIORITY</span>;
      case 'MEDIUM':
        return <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-500 text-white rounded-md">MEDIUM</span>;
      case 'LOW':
      default:
        return <span className="px-2 py-0.5 text-[10px] font-bold bg-slate-200 text-slate-700 rounded-md">LOW</span>;
    }
  };

  return (
    <div id="bento-dashboard-grid" className="space-y-4">
      {/* SECTION 1: SALES INTELLIGENCE & REVENUE ATTRIBUTION COMMAND BAR */}
      <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-sm border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-600 text-white flex items-center justify-center font-bold">
              <Radio className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-base tracking-tight text-white">Revenue Attribution & Sales Intelligence</h2>
                <span className="text-[10px] bg-orange-500/20 text-orange-400 px-2 py-0.5 rounded-full font-bold uppercase border border-orange-500/30">
                  Boona FM 91.8 Station Engine
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Real-time commercial performance across Western Uganda broadcasting territories
              </p>
            </div>
          </div>

          {/* Sub-tab Navigation within Intelligence Suite */}
          <div className="flex bg-slate-800/90 p-1 rounded-xl border border-slate-700/80 text-xs font-semibold">
            {(['OVERVIEW', 'FUNNEL', 'TERRITORY', 'LEADERBOARD'] as const).map((tabKey) => (
              <button
                key={tabKey}
                onClick={() => setActiveIntelTab(tabKey)}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  activeIntelTab === tabKey
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tabKey}
              </button>
            ))}
          </div>
        </div>

        {/* 6 Key Revenue KPIs Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700/60">
            <span className="text-[10px] text-slate-400 uppercase font-bold block">Active Pipeline</span>
            <p className="text-lg font-black text-white mt-0.5">{formatUGX(totalPipelineUGX)}</p>
            <span className="text-[10px] text-slate-400 font-medium">{openOpps.length} open deals</span>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700/60">
            <span className="text-[10px] text-slate-400 uppercase font-bold block">Weighted Value</span>
            <p className="text-lg font-black text-amber-400 mt-0.5">{formatUGX(totalWeightedUGX)}</p>
            <span className="text-[10px] text-slate-400 font-medium">Probability adjusted</span>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700/60">
            <span className="text-[10px] text-slate-400 uppercase font-bold block">Closed Won Revenue</span>
            <p className="text-lg font-black text-emerald-400 mt-0.5">{formatUGX(totalWonUGX)}</p>
            <span className="text-[10px] text-emerald-400 font-semibold">{wonOpps.length} contracts signed</span>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700/60">
            <span className="text-[10px] text-slate-400 uppercase font-bold block">Quota Attainment</span>
            <p className="text-lg font-black text-orange-400 mt-0.5">{quotaAttainmentPct}%</p>
            <span className="text-[10px] text-slate-400 font-medium">of UGX 50M Target</span>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700/60">
            <span className="text-[10px] text-slate-400 uppercase font-bold block">Win Rate</span>
            <p className="text-lg font-black text-blue-400 mt-0.5">{winRatePct}%</p>
            <span className="text-[10px] text-slate-400 font-medium">Closed deals ratio</span>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-700/60">
            <span className="text-[10px] text-slate-400 uppercase font-bold block">Avg Deal Size</span>
            <p className="text-lg font-black text-purple-300 mt-0.5">{formatUGX(avgDealSizeUGX)}</p>
            <span className="text-[10px] text-slate-400 font-medium">Per won contract</span>
          </div>
        </div>

        {/* Dynamic Intelligence Viewport */}
        {activeIntelTab === 'FUNNEL' && (
          <div className="pt-2 border-t border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-300">Sales Conversion Funnel (Stage by Stage Dropoff)</span>
              <span className="text-slate-400">Total Pipeline: {formatUGX(totalPipelineUGX + totalWonUGX)}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
              {funnelStages.map((st, idx) => (
                <div key={st.stage} className="bg-slate-800 p-2.5 rounded-xl border border-slate-700 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-slate-200 truncate">{st.label.split('.')[1]}</span>
                    <span className="text-[10px] font-bold bg-slate-700 px-1.5 py-0.5 rounded text-white">{st.count}</span>
                  </div>
                  <div className="text-xs font-black text-orange-400">{formatUGX(st.valueUGX)}</div>
                  <div className="w-full bg-slate-700 h-1.5 rounded-full overflow-hidden">
                    <div className={`h-full ${st.color}`} style={{ width: `${Math.min(100, (st.count / Math.max(1, leads.length)) * 100)}%` }}></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeIntelTab === 'TERRITORY' && (
          <div className="pt-2 border-t border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-300">Western Uganda Coverage Districts Performance</span>
              <span className="text-slate-400">Primary Transmission Hubs</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {districtPerformance.map((dist) => (
                <div key={dist.district} className="bg-slate-800 p-2.5 rounded-xl border border-slate-700 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-white">{dist.district}</span>
                    <span className="text-[10px] text-emerald-400 font-bold">{dist.wonCount} won</span>
                  </div>
                  <div className="text-xs font-black text-amber-400">{formatUGX(dist.wonRevenue)}</div>
                  <div className="text-[10px] text-slate-400 font-medium">Pipeline: {formatUGX(dist.openPipeline)}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeIntelTab === 'LEADERBOARD' && (
          <div className="pt-2 border-t border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-300">Sales Representative Attainment Leaderboard</span>
              <span className="text-slate-400">Individual Quotas</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {repLeaderboard.map((rep) => (
                <div key={rep.name} className="bg-slate-800 p-3 rounded-xl border border-slate-700 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-orange-600 text-white flex items-center justify-center font-bold text-xs">
                        {rep.name[0]}
                      </div>
                      <span className="font-bold text-xs text-white">{rep.name}</span>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      rep.attainment >= 70 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                    }`}>
                      {rep.attainment}% Quota
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Won Revenue</span>
                      <span className="font-black text-emerald-400">{formatUGX(rep.wonRevenue)}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block">Win Rate</span>
                      <span className="font-bold text-blue-300">{rep.winRate}%</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* SECTION 2: PRIORITIZED SALES QUEUE CALLOUT */}
      <div className="bg-linear-to-r from-orange-600 via-amber-600 to-orange-700 text-white p-4.5 rounded-2xl shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 bg-white/20 backdrop-blur-xs rounded-xl flex items-center justify-center font-bold text-white shrink-0">
            <ListOrdered className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-base tracking-tight">Prioritized Sales Queue Ready</h2>
              <span className="text-[10px] bg-white/20 text-white px-2 py-0.5 rounded-full font-bold uppercase">
                Deterministic Engine
              </span>
            </div>
            <p className="text-xs text-orange-100 mt-0.5">
              {highPriorityCount} High-Priority prospects awaiting immediate outreach in your territory.
            </p>
          </div>
        </div>
        <button
          onClick={() => onNavigateTab('sales-queue')}
          className="px-4 py-2 bg-white text-orange-700 hover:bg-orange-50 font-bold rounded-xl text-xs shadow-xs transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <span>Open Sales Queue</span>
          <ArrowUpRight className="w-4 h-4" />
        </button>
      </div>

      {/* SECTION 3: TOP 4 BENTO TILES */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Tile 1: Total Leads */}
        <div 
          id="bento-card-total-leads"
          onClick={() => onNavigateTab('leads')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-orange-300 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">Total Leads</p>
            <div className="w-8 h-8 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center group-hover:bg-orange-600 group-hover:text-white transition-colors">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold mt-2 text-slate-900 tracking-tight">{totalLeads}</p>
          <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-500 font-medium">
            <span>{unassignedCount} unassigned</span>
            <span>•</span>
            <span className="text-orange-600 font-semibold">{followUpRequiredCount} require action</span>
          </div>
        </div>

        {/* Tile 2: Pipeline Value */}
        <div 
          id="bento-card-pipeline-value"
          onClick={() => onNavigateTab('pipeline')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-orange-300 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">Pipeline Value</p>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold mt-2 text-slate-900 tracking-tight">{formatUGX(totalPipelineUGX)}</p>
          <p className="text-xs text-slate-500 mt-1 font-medium">Estimated broadcast ad volume</p>
        </div>

        {/* Tile 3: Qualified Deals */}
        <div 
          id="bento-card-qualified-leads"
          onClick={() => onNavigateTab('pipeline')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-orange-300 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">Qualified Leads</p>
            <span className="text-[11px] font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full">
              {totalLeads > 0 ? Math.round((qualifiedLeads / totalLeads) * 100) : 0}% Conversion
            </span>
          </div>
          <p className="text-3xl font-bold mt-2 text-slate-900 tracking-tight">{qualifiedLeads}</p>
          <div className="w-full bg-slate-100 h-1.5 rounded-full mt-3 overflow-hidden">
            <div 
              className="bg-orange-500 h-full rounded-full transition-all duration-500" 
              style={{ width: `${totalLeads > 0 ? Math.min(100, Math.round((qualifiedLeads / totalLeads) * 100)) : 0}%` }}
            ></div>
          </div>
        </div>

        {/* Tile 4: Avg Score */}
        <div 
          id="bento-card-avg-score"
          onClick={() => onNavigateTab('leads')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-orange-300 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">Avg Lead Score</p>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold mt-2 text-slate-900 tracking-tight">{avgScore} <span className="text-sm font-normal text-slate-400">/ 100</span></p>
          <p className="text-xs text-slate-500 mt-1 font-medium">Deterministic 7-dimension score</p>
        </div>
      </div>

      {/* SECTION 4: QUALIFICATION & SALES PRIORITY BREAKDOWN STRIP */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Temperature Distribution (3-Tier) */}
        <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Qualification Temperature (3-Tier)</h3>
            <span className="text-[11px] text-slate-400">Deterministic Bands</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl">
              <div className="flex items-center justify-center gap-1 text-rose-700 text-xs font-bold">
                <Flame className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                <span>HOT (80-100)</span>
              </div>
              <p className="text-2xl font-black text-rose-700 mt-1">{hotCount}</p>
              <p className="text-[10px] text-rose-600 font-medium">Immediate broadcast fit</p>
            </div>
            <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl">
              <div className="flex items-center justify-center gap-1 text-amber-800 text-xs font-bold">
                <ThermometerSun className="w-3.5 h-3.5 text-amber-600" />
                <span>WARM (60-79)</span>
              </div>
              <p className="text-2xl font-black text-amber-800 mt-1">{warmCount}</p>
              <p className="text-[10px] text-amber-700 font-medium">High potential reach</p>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="flex items-center justify-center gap-1 text-slate-700 text-xs font-bold">
                <Snowflake className="w-3.5 h-3.5 text-slate-400" />
                <span>COLD (0-59)</span>
              </div>
              <p className="text-2xl font-black text-slate-700 mt-1">{coldCount}</p>
              <p className="text-[10px] text-slate-500 font-medium">Nurture or verify</p>
            </div>
          </div>
        </div>

        {/* Lead Sales Priority Breakdown */}
        <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Sales Queue Priority</h3>
            <span className="text-[11px] text-slate-400">Algorithm Ranked</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-3 bg-red-50/80 border border-red-200 rounded-xl">
              <div className="flex items-center justify-center gap-1 text-red-800 text-xs font-bold">
                <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                <span>HIGH PRIORITY</span>
              </div>
              <p className="text-2xl font-black text-red-700 mt-1">{highPriorityCount}</p>
              <p className="text-[10px] text-red-600 font-medium">Urgent outreach</p>
            </div>
            <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl">
              <div className="flex items-center justify-center gap-1 text-amber-900 text-xs font-bold">
                <span>MEDIUM PRIORITY</span>
              </div>
              <p className="text-2xl font-black text-amber-800 mt-1">{mediumPriorityCount}</p>
              <p className="text-[10px] text-amber-700 font-medium">Scheduled pipeline</p>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="flex items-center justify-center gap-1 text-slate-700 text-xs font-bold">
                <span>LOW PRIORITY</span>
              </div>
              <p className="text-2xl font-black text-slate-700 mt-1">{lowPriorityCount}</p>
              <p className="text-[10px] text-slate-500 font-medium">Long-term nurture</p>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 5: MIDDLE BENTO SECTION: AI RADAR + URGENT FOLLOW-UPS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Bento AI Opportunity Radar (Span 2) */}
        <div id="bento-ai-opportunity-radar" className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 bg-orange-100 text-orange-700 rounded-lg flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base tracking-tight">AI Opportunity Radar & Priority Triggers</h3>
                  <p className="text-xs text-slate-500">Live trigger scan for Western Uganda broadcast ads</p>
                </div>
              </div>
              <span className="text-[10px] bg-orange-100 text-orange-700 px-2.5 py-1 rounded-full font-bold uppercase tracking-wider">
                Action Recommended
              </span>
            </div>

            <div className="space-y-3">
              {hotLeads.slice(0, 3).map((lead) => (
                <div 
                  key={lead.id}
                  onClick={() => onSelectLead(lead)}
                  className="flex items-start justify-between gap-4 p-3.5 bg-slate-50 hover:bg-orange-50/50 rounded-xl border border-slate-100 hover:border-orange-200 transition-all cursor-pointer group"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold text-slate-900 group-hover:text-orange-700 transition-colors truncate">
                        {lead.companyName}
                      </p>
                      <span className="text-xs font-semibold text-slate-500 shrink-0">
                        ({lead.district})
                      </span>
                      {getTemperatureBadge(lead.temperature, lead.score.totalScore)}
                      {getPriorityBadge(lead.salesPriority)}
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-1 mt-1">
                      {lead.advertisingTrigger || lead.notes || `High ${lead.industry} demand across Western Uganda.`}
                    </p>
                    <div className="flex items-center gap-2 mt-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                        {lead.pipelineStage}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-600">
                        Est. {formatUGX(lead.estimatedOpportunityUGX)}
                      </span>
                      {lead.recommendedNextAction && (
                        <span className="text-[10px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                          Next: {lead.recommendedNextAction.label}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0 flex flex-col items-end justify-center">
                    <div className="flex items-baseline gap-0.5">
                      <span className="text-xl font-black text-orange-600">{lead.score.totalScore}</span>
                      <span className="text-[10px] text-slate-400 font-bold">/100</span>
                    </div>
                    <p className="text-[9px] uppercase font-bold text-slate-400">Score</p>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenPitchModal(lead);
                      }}
                      className="mt-1.5 flex items-center gap-1 text-[11px] text-orange-600 font-bold hover:text-orange-700 hover:underline"
                    >
                      <Send className="w-3 h-3" />
                      <span>Pitch</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-medium">Deterministic triggers updated hourly</span>
            <button 
              onClick={() => onNavigateTab('sales-queue')}
              className="font-bold text-orange-600 hover:text-orange-700 flex items-center gap-1 cursor-pointer"
            >
              <span>View Full Prioritized Sales Queue</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Bento Urgent Follow-ups & Priority Feed (Span 1) */}
        <div id="bento-follow-ups-card" className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 bg-red-50 text-red-600 rounded-lg flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-slate-900 text-base tracking-tight">Today's Follow-ups</h3>
              </div>
              <span className="text-[10px] bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-bold">
                {pendingFollowUps.length} Pending
              </span>
            </div>

            <div className="space-y-2.5">
              {pendingFollowUps.slice(0, 3).map((task) => (
                <div 
                  key={task.id} 
                  className="p-3 bg-slate-50 rounded-xl border border-slate-100 hover:border-slate-200 transition-all"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-slate-800 truncate">{task.companyName}</span>
                    <span className="text-[9px] font-bold bg-red-100 text-red-700 px-1.5 py-0.5 rounded uppercase">
                      {task.priority}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2 mt-1 leading-snug">{task.title}</p>
                  <div className="flex items-center justify-between mt-2 pt-1 border-t border-slate-200/60 text-[10px] text-slate-500 font-medium">
                    <span>Rep: {task.assignedTo}</span>
                    <span className="text-orange-600 font-semibold">Due: {task.dueAt.slice(0, 10)}</span>
                  </div>
                </div>
              ))}

              {pendingFollowUps.length === 0 && (
                <div className="text-center py-8 text-slate-400 text-xs">
                  <CheckCircle2 className="w-6 h-6 mx-auto mb-1.5 text-emerald-500" />
                  <p>All scheduled follow-ups are completed!</p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Zero pipeline leakage</span>
            <button 
              onClick={() => onNavigateTab('activities')}
              className="font-bold text-orange-600 hover:text-orange-700 flex items-center gap-1 cursor-pointer"
            >
              <span>View All Tasks</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 6: BOTTOM BENTO: RECENT HIGH-PRIORITY LEADS TABLE */}
      <div id="bento-recent-leads-table-card" className="bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col overflow-hidden">
        <div className="p-4.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-slate-800 text-base">Top Ranked Sales Leads</h3>
            <span className="text-xs text-slate-500">Sorted by Priority & Deterministic Qualification</span>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => onNavigateTab('sales-queue')}
              className="text-xs text-orange-600 font-semibold hover:underline flex items-center gap-1"
            >
              <span>Go to Sales Queue</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 text-[11px] uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-5 py-3 font-semibold">Company & District</th>
                <th className="px-5 py-3 font-semibold">Temperature</th>
                <th className="px-5 py-3 font-semibold">Sales Priority</th>
                <th className="px-5 py-3 font-semibold">Next Recommended Action</th>
                <th className="px-5 py-3 font-semibold">Est. Value (UGX)</th>
                <th className="px-5 py-3 font-semibold">Score</th>
                <th className="px-5 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hotLeads.map((lead) => (
                <tr 
                  key={lead.id} 
                  onClick={() => onSelectLead(lead)}
                  className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                >
                  <td className="px-5 py-3.5 font-semibold text-slate-900">
                    <div>
                      <p className="truncate max-w-xs">{lead.companyName}</p>
                      <p className="text-xs text-slate-500 font-normal">{lead.district} • {lead.industry}</p>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    {getTemperatureBadge(lead.temperature, lead.score.totalScore)}
                  </td>
                  <td className="px-5 py-3.5">
                    {getPriorityBadge(lead.salesPriority)}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-700">
                    {lead.recommendedNextAction ? (
                      <span className="font-medium text-indigo-700 bg-indigo-50/80 px-2 py-0.5 rounded">
                        {lead.recommendedNextAction.label}
                      </span>
                    ) : (
                      <span className="text-slate-400">Qualify</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-xs font-semibold text-slate-800">
                    {formatUGX(lead.estimatedOpportunityUGX)}
                  </td>
                  <td className="px-5 py-3.5 font-black text-orange-600 text-sm">
                    {lead.score.totalScore}
                  </td>
                  <td className="px-5 py-3.5 text-right space-x-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenPitchModal(lead);
                      }}
                      className="px-2.5 py-1 bg-orange-50 hover:bg-orange-100 text-orange-700 font-bold rounded-lg text-xs transition-colors"
                    >
                      AI Pitch
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectLead(lead);
                      }}
                      className="text-slate-600 hover:text-slate-900 font-semibold text-xs"
                    >
                      Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
