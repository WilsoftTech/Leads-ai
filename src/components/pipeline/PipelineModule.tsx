import React, { useState, useMemo } from 'react';
import { 
  Plus, 
  ChevronRight, 
  ChevronLeft, 
  Sparkles, 
  FileText, 
  MessageSquare, 
  MapPin,
  TrendingUp,
  DollarSign,
  Trophy,
  XCircle,
  Clock,
  Filter,
  Search,
  LayoutGrid,
  List,
  AlertCircle,
  CheckCircle2,
  Calendar,
  User,
  Flame,
  ThermometerSun,
  Snowflake,
  ArrowUpDown,
  Tag
} from 'lucide-react';
import { 
  Lead, 
  PipelineStage, 
  Opportunity, 
  StandardLossReason, 
  ProductServiceType, 
  UserRole 
} from '../../types';
import { 
  STANDARD_LOSS_REASONS, 
  STANDARD_PRODUCT_SERVICES, 
  STAGE_PROBABILITIES, 
  formatUGX 
} from '../../utils/salesIntelligenceEngine';
import { WonAttributionModal } from '../workflow/WonAttributionModal';

interface PipelineModuleProps {
  leads: Lead[];
  opportunities?: Opportunity[];
  currentUserRole?: UserRole;
  currentUserId?: string;
  onSelectLead: (lead: Lead) => void;
  onSelectOpportunity?: (opp: Opportunity) => void;
  onUpdateLeadStage: (leadId: string, newStage: PipelineStage, lossReason?: string) => void;
  onTransitionOpportunityStage?: (oppId: string, newStage: PipelineStage, payload?: any) => Promise<void>;
  onCreateOpportunity?: (oppData: any) => Promise<void>;
  onOpenPitchModal: (lead: Lead) => void;
  onOpenNewLeadModal: () => void;
}

const PIPELINE_COLUMNS: { key: PipelineStage; label: string; color: string; badgeColor: string }[] = [
  { key: 'QUALIFIED', label: '1. Qualified', color: 'border-t-blue-500', badgeColor: 'bg-blue-50 text-blue-700 border-blue-200' },
  { key: 'CONTACTED', label: '2. Contacted', color: 'border-t-indigo-500', badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { key: 'RESPONDED', label: '3. Engaged / Replied', color: 'border-t-cyan-500', badgeColor: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  { key: 'MEETING', label: '4. Meeting / Pitch', color: 'border-t-purple-500', badgeColor: 'bg-purple-50 text-purple-700 border-purple-200' },
  { key: 'PROPOSAL', label: '5. Proposal Sent', color: 'border-t-amber-500', badgeColor: 'bg-amber-50 text-amber-800 border-amber-200' },
  { key: 'NEGOTIATION', label: '6. Negotiation', color: 'border-t-orange-500', badgeColor: 'bg-orange-50 text-orange-800 border-orange-200' },
  { key: 'WON', label: '7. Closed Won 🎉', color: 'border-t-green-500', badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  { key: 'LOST', label: '8. Closed Lost', color: 'border-t-red-500', badgeColor: 'bg-rose-50 text-rose-800 border-rose-200' },
];

export const PipelineModule: React.FC<PipelineModuleProps> = ({
  leads,
  opportunities = [],
  currentUserRole = 'SALES_REP',
  currentUserId,
  onSelectLead,
  onSelectOpportunity,
  onUpdateLeadStage,
  onTransitionOpportunityStage,
  onCreateOpportunity,
  onOpenPitchModal,
  onOpenNewLeadModal,
}) => {
  const [viewMode, setViewMode] = useState<'KANBAN' | 'TABLE'>('KANBAN');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDistrict, setFilterDistrict] = useState('ALL');
  const [filterProduct, setFilterProduct] = useState('ALL');
  const [filterSalesperson, setFilterSalesperson] = useState('ALL');
  const [filterStage, setFilterStage] = useState('ALL');

  // Modals state
  const [lossModalOpp, setLossModalOpp] = useState<Opportunity | null>(null);
  const [lossReasonSelect, setLossReasonSelect] = useState<StandardLossReason>('PRICE_TOO_HIGH');
  const [lossNotesInput, setLossNotesInput] = useState('');

  const [winModalOpp, setWinModalOpp] = useState<Opportunity | null>(null);
  const [winAmountInput, setWinAmountInput] = useState<number>(0);

  const [isAddingOpportunity, setIsAddingOpportunity] = useState(false);
  const [newOppLeadId, setNewOppLeadId] = useState(leads[0]?.id || '');
  const [newOppTitle, setNewOppTitle] = useState('');
  const [newOppAmount, setNewOppAmount] = useState<number>(3500000);
  const [newOppProduct, setNewOppProduct] = useState<ProductServiceType>('SPOT_CAMPAIGN');
  const [newOppStage, setNewOppStage] = useState<PipelineStage>('QUALIFIED');
  const [newOppCloseDate, setNewOppCloseDate] = useState(
    new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString().slice(0, 10)
  );

  // Normalize pipeline items: merge opportunities with leads
  const allPipelineDeals: Opportunity[] = useMemo(() => {
    if (opportunities && opportunities.length > 0) {
      return opportunities;
    }
    // Fallback: derive opportunities from leads
    return leads.map((l) => {
      const stage = l.pipelineStage || 'QUALIFIED';
      const prob = STAGE_PROBABILITIES[stage] ?? 20;
      const amount = l.estimatedOpportunityUGX || 3500000;
      return {
        id: `opp_derived_${l.id}`,
        leadId: l.id,
        companyId: l.companyId,
        companyName: l.companyName,
        contactName: l.contactName,
        contactPhone: l.phone,
        district: l.district,
        title: `${l.industry || 'Radio'} Campaign - ${l.companyName}`,
        productService: 'SPOT_CAMPAIGN',
        amountUGX: amount,
        probability: prob,
        weightedValueUGX: Math.round((amount * prob) / 100),
        stage,
        expectedCloseDate: l.nextFollowUpDate || null,
        isWon: stage === 'WON',
        isLost: stage === 'LOST',
        lossReason: l.lossReason,
        assignedUserId: l.assignedUserId,
        assignedSalesperson: l.assignedSalesperson || 'Willis K.',
        leadTemperature: l.temperature,
        leadPriority: l.salesPriority,
        priorityScore: l.priorityScore || l.score?.totalScore || 70,
        createdAt: l.createdAt,
        updatedAt: l.updatedAt,
      };
    });
  }, [opportunities, leads]);

  // Unique filters
  const uniqueDistricts = useMemo(() => {
    const set = new Set<string>();
    allPipelineDeals.forEach((d) => {
      if (d.district) set.add(d.district);
    });
    return Array.from(set).sort();
  }, [allPipelineDeals]);

  const uniqueSalespersons = useMemo(() => {
    const set = new Set<string>();
    allPipelineDeals.forEach((d) => {
      if (d.assignedSalesperson) set.add(d.assignedSalesperson);
    });
    return Array.from(set).sort();
  }, [allPipelineDeals]);

  // Filtered deals
  const filteredDeals = useMemo(() => {
    let list = [...allPipelineDeals];

    if (currentUserRole === 'SALES_REP' && currentUserId) {
      list = list.filter((d) => d.assignedUserId === currentUserId || !d.assignedUserId);
    } else if (filterSalesperson !== 'ALL') {
      list = list.filter((d) => d.assignedSalesperson === filterSalesperson);
    }

    if (filterDistrict !== 'ALL') {
      list = list.filter((d) => d.district?.toLowerCase() === filterDistrict.toLowerCase());
    }

    if (filterProduct !== 'ALL') {
      list = list.filter((d) => d.productService === filterProduct);
    }

    if (filterStage !== 'ALL') {
      list = list.filter((d) => d.stage === filterStage);
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      list = list.filter((d) =>
        d.title.toLowerCase().includes(q) ||
        d.companyName.toLowerCase().includes(q) ||
        (d.contactName && d.contactName.toLowerCase().includes(q)) ||
        (d.district && d.district.toLowerCase().includes(q))
      );
    }

    return list;
  }, [allPipelineDeals, currentUserRole, currentUserId, filterSalesperson, filterDistrict, filterProduct, filterStage, searchTerm]);

  // Financial aggregates
  const totalActivePipelineUGX = filteredDeals
    .filter((d) => d.stage !== 'LOST' && d.stage !== 'WON')
    .reduce((sum, d) => sum + d.amountUGX, 0);

  const totalWeightedPipelineUGX = filteredDeals
    .filter((d) => d.stage !== 'LOST' && d.stage !== 'WON')
    .reduce((sum, d) => sum + (d.weightedValueUGX || Math.round((d.amountUGX * d.probability) / 100)), 0);

  const totalWonRevenueUGX = filteredDeals
    .filter((d) => d.stage === 'WON' || d.isWon)
    .reduce((sum, d) => sum + d.amountUGX, 0);

  const totalClosedCount = filteredDeals.filter((d) => d.stage === 'WON' || d.stage === 'LOST').length;
  const wonCount = filteredDeals.filter((d) => d.stage === 'WON' || d.isWon).length;
  const winRate = totalClosedCount > 0 ? Math.round((wonCount / totalClosedCount) * 100) : 0;

  // Handlers for stage progression
  const handleAdvanceDealStage = async (deal: Opportunity) => {
    const currentIndex = PIPELINE_COLUMNS.findIndex((s) => s.key === deal.stage);
    if (currentIndex >= 0 && currentIndex < PIPELINE_COLUMNS.length - 1) {
      const nextStage = PIPELINE_COLUMNS[currentIndex + 1].key;
      if (nextStage === 'LOST') {
        setLossModalOpp(deal);
        setLossReasonSelect('PRICE_TOO_HIGH');
        setLossNotesInput('');
      } else if (nextStage === 'WON') {
        setWinModalOpp(deal);
        setWinAmountInput(deal.amountUGX);
      } else {
        if (onTransitionOpportunityStage) {
          await onTransitionOpportunityStage(deal.id, nextStage);
        } else {
          onUpdateLeadStage(deal.leadId, nextStage);
        }
      }
    }
  };

  const handleRetreatDealStage = async (deal: Opportunity) => {
    const currentIndex = PIPELINE_COLUMNS.findIndex((s) => s.key === deal.stage);
    if (currentIndex > 0) {
      const prevStage = PIPELINE_COLUMNS[currentIndex - 1].key;
      if (onTransitionOpportunityStage) {
        await onTransitionOpportunityStage(deal.id, prevStage);
      } else {
        onUpdateLeadStage(deal.leadId, prevStage);
      }
    }
  };

  const handleConfirmWin = async () => {
    if (!winModalOpp) return;
    if (onTransitionOpportunityStage) {
      await onTransitionOpportunityStage(winModalOpp.id, 'WON', {
        amountUGX: winAmountInput,
        actualCloseDate: new Date().toISOString(),
      });
    } else {
      onUpdateLeadStage(winModalOpp.leadId, 'WON');
    }
    setWinModalOpp(null);
  };

  const handleConfirmLoss = async () => {
    if (!lossModalOpp) return;
    if (onTransitionOpportunityStage) {
      await onTransitionOpportunityStage(lossModalOpp.id, 'LOST', {
        lossReason: lossReasonSelect,
        lossNotes: lossNotesInput,
        actualCloseDate: new Date().toISOString(),
      });
    } else {
      onUpdateLeadStage(lossModalOpp.leadId, 'LOST', lossReasonSelect);
    }
    setLossModalOpp(null);
  };

  const handleSaveNewOpportunity = async () => {
    if (!newOppTitle.trim()) return;
    const targetLead = leads.find((l) => l.id === newOppLeadId);
    const oppPayload = {
      leadId: newOppLeadId,
      companyId: targetLead?.companyId,
      companyName: targetLead?.companyName || 'Corporate Client',
      contactName: targetLead?.contactName,
      contactPhone: targetLead?.phone,
      district: targetLead?.district || 'Mbarara',
      title: newOppTitle.trim(),
      productService: newOppProduct,
      amountUGX: Number(newOppAmount),
      stage: newOppStage,
      probability: STAGE_PROBABILITIES[newOppStage] ?? 30,
      expectedCloseDate: `${newOppCloseDate}T17:00:00Z`,
      assignedUserId: targetLead?.assignedUserId || currentUserId,
      assignedSalesperson: targetLead?.assignedSalesperson || 'Willis K.',
    };

    if (onCreateOpportunity) {
      await onCreateOpportunity(oppPayload);
    }
    setIsAddingOpportunity(false);
    setNewOppTitle('');
  };

  const getTemperatureIcon = (temp?: string) => {
    if (temp === 'HOT') return <Flame className="w-3 h-3 text-rose-500 fill-rose-500" />;
    if (temp === 'WARM') return <ThermometerSun className="w-3 h-3 text-amber-500" />;
    return <Snowflake className="w-3 h-3 text-slate-400" />;
  };

  return (
    <div id="pipeline-module-container" className="space-y-4">
      {/* Top Commercial Pipeline Stats Banner */}
      <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">Active Pipeline Value</span>
            <p className="text-xl font-black text-slate-900">{formatUGX(totalActivePipelineUGX)}</p>
          </div>
          <div className="h-8 w-px bg-slate-200 hidden sm:block"></div>
          <div>
            <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">Weighted Pipeline</span>
            <p className="text-xl font-black text-amber-600">{formatUGX(totalWeightedPipelineUGX)}</p>
          </div>
          <div className="h-8 w-px bg-slate-200 hidden sm:block"></div>
          <div>
            <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">Closed Won Contracts</span>
            <p className="text-xl font-black text-emerald-600">{formatUGX(totalWonRevenueUGX)}</p>
          </div>
          <div className="h-8 w-px bg-slate-200 hidden sm:block"></div>
          <div>
            <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">Win Rate</span>
            <p className="text-xl font-black text-blue-600">{winRate}%</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* View Toggle */}
          <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              onClick={() => setViewMode('KANBAN')}
              className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition-all ${
                viewMode === 'KANBAN' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Kanban Board View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Kanban</span>
            </button>
            <button
              onClick={() => setViewMode('TABLE')}
              className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition-all ${
                viewMode === 'TABLE' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Table List View"
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden md:inline">List</span>
            </button>
          </div>

          <button
            onClick={() => setIsAddingOpportunity(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Opportunity</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          {/* Search */}
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search deals, clients, or districts..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-orange-500"
            />
          </div>

          {/* District Filter */}
          <select
            value={filterDistrict}
            onChange={(e) => setFilterDistrict(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 cursor-pointer"
          >
            <option value="ALL">All Districts</option>
            {uniqueDistricts.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          {/* Product Filter */}
          <select
            value={filterProduct}
            onChange={(e) => setFilterProduct(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 cursor-pointer"
          >
            <option value="ALL">All Products / Formats</option>
            {STANDARD_PRODUCT_SERVICES.map((p) => (
              <option key={p.key} value={p.key}>{p.label.split('(')[0]}</option>
            ))}
          </select>

          {/* Salesperson Filter (for Managers) */}
          {currentUserRole !== 'SALES_REP' && (
            <select
              value={filterSalesperson}
              onChange={(e) => setFilterSalesperson(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 cursor-pointer"
            >
              <option value="ALL">All Sales Representatives</option>
              {uniqueSalespersons.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          )}
        </div>

        <div className="text-[11px] font-semibold text-slate-500">
          Showing {filteredDeals.length} active deals
        </div>
      </div>

      {/* KANBAN VIEW */}
      {viewMode === 'KANBAN' && (
        <div className="overflow-x-auto pb-4">
          <div className="flex gap-3.5 min-w-max">
            {PIPELINE_COLUMNS.map((col) => {
              const colDeals = filteredDeals.filter((d) => {
                if (col.key === 'RESPONDED') return d.stage === 'RESPONDED' || d.stage === 'ENGAGED';
                if (col.key === 'MEETING') return d.stage === 'MEETING' || d.stage === 'MEETING_SCHEDULED' || d.stage === 'MEETING_COMPLETED';
                if (col.key === 'PROPOSAL') return d.stage === 'PROPOSAL' || d.stage === 'PROPOSAL_SENT';
                return d.stage === col.key;
              });

              const colTotalUGX = colDeals.reduce((sum, d) => sum + d.amountUGX, 0);

              return (
                <div
                  key={col.key}
                  id={`kanban-col-${col.key.toLowerCase()}`}
                  className="w-76 bg-slate-100/70 rounded-2xl border border-slate-200/80 flex flex-col max-h-[calc(100vh-230px)]"
                >
                  {/* Column Header */}
                  <div className={`p-3.5 bg-white rounded-t-2xl border-b border-slate-200 border-t-4 ${col.color} shadow-xs`}>
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-xs text-slate-900 truncate">{col.label}</h4>
                      <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full border border-slate-200">
                        {colDeals.length}
                      </span>
                    </div>
                    <div className="text-[11px] font-bold text-slate-600 mt-1 flex items-center justify-between">
                      <span>{formatUGX(colTotalUGX)}</span>
                      <span className="text-[10px] font-normal text-slate-400">
                        {col.key === 'WON' ? '100% Won' : col.key === 'LOST' ? '0%' : `${STAGE_PROBABILITIES[col.key] || 20}% avg prob`}
                      </span>
                    </div>
                  </div>

                  {/* Deal Cards Container */}
                  <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1">
                    {colDeals.map((deal) => {
                      const linkedLead = leads.find((l) => l.id === deal.leadId);
                      const isClosingSoon = deal.expectedCloseDate && (new Date(deal.expectedCloseDate).getTime() - Date.now()) <= 7 * 24 * 3600 * 1000 && deal.stage !== 'WON' && deal.stage !== 'LOST';

                      return (
                        <div
                          key={deal.id}
                          onClick={() => {
                            if (onSelectOpportunity) onSelectOpportunity(deal);
                            if (linkedLead) onSelectLead(linkedLead);
                          }}
                          className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs hover:shadow-xs hover:border-orange-300 transition-all cursor-pointer space-y-2 group"
                        >
                          {/* Deal Header */}
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-bold text-xs text-slate-900 group-hover:text-orange-700 transition-colors leading-snug line-clamp-1">
                                {deal.title}
                              </div>
                              <div className="text-[11px] font-medium text-slate-500 mt-0.5 truncate">
                                {deal.companyName}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {getTemperatureIcon(deal.leadTemperature)}
                              <span className="text-[10px] font-bold text-slate-700">{deal.priorityScore || 70}</span>
                            </div>
                          </div>

                          {/* Commercial Value & Weighted */}
                          <div className="pt-1.5 pb-1 border-t border-slate-100 flex items-center justify-between">
                            <div>
                              <span className="text-[10px] text-slate-400 block uppercase font-bold">Deal Value</span>
                              <span className="font-black text-xs text-slate-900">{formatUGX(deal.amountUGX)}</span>
                            </div>
                            <div className="text-right">
                              <span className="text-[10px] text-slate-400 block uppercase font-bold">Weighted</span>
                              <span className="font-bold text-xs text-amber-600">
                                {formatUGX(deal.weightedValueUGX || Math.round((deal.amountUGX * deal.probability) / 100))}
                              </span>
                            </div>
                          </div>

                          {/* Probability Bar */}
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px] text-slate-500 font-semibold">
                              <span>Win Probability</span>
                              <span>{deal.probability}%</span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full transition-all ${
                                  deal.probability >= 70 ? 'bg-emerald-500' : deal.probability >= 40 ? 'bg-amber-500' : 'bg-blue-400'
                                }`}
                                style={{ width: `${deal.probability}%` }}
                              ></div>
                            </div>
                          </div>

                          {/* Meta Badges */}
                          <div className="flex items-center justify-between gap-1 text-[10px] text-slate-500 pt-1">
                            <div className="flex items-center gap-1 truncate">
                              <MapPin className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                              <span className="truncate">{deal.district || 'Western UG'}</span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0 text-slate-600 font-medium">
                              <User className="w-2.5 h-2.5 text-slate-400" />
                              <span>{deal.assignedSalesperson.split(' ')[0]}</span>
                            </div>
                          </div>

                          {/* Loss Reason Pill */}
                          {deal.lossReason && (deal.stage === 'LOST' || deal.isLost) && (
                            <div className="text-[10px] text-rose-700 bg-rose-50 p-1.5 rounded-lg border border-rose-200">
                              Loss: {STANDARD_LOSS_REASONS.find(r => r.key === deal.lossReason)?.label || deal.lossReason}
                            </div>
                          )}

                          {/* Approaching Close Warning */}
                          {isClosingSoon && (
                            <div className="text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 flex items-center gap-1">
                              <AlertCircle className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                              <span>Closing this week</span>
                            </div>
                          )}

                          {/* Card Action Footer */}
                          <div className="pt-1.5 flex items-center justify-between border-t border-slate-100">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRetreatDealStage(deal);
                              }}
                              className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                              title="Move back"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>

                            <div className="flex items-center gap-1.5">
                              {deal.stage !== 'WON' && deal.stage !== 'LOST' && (
                                <>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setWinModalOpp(deal);
                                      setWinAmountInput(deal.amountUGX);
                                    }}
                                    className="p-1 text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors cursor-pointer"
                                    title="Mark as WON"
                                  >
                                    <Trophy className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setLossModalOpp(deal);
                                      setLossReasonSelect('PRICE_TOO_HIGH');
                                      setLossNotesInput('');
                                    }}
                                    className="p-1 text-rose-500 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                                    title="Mark as LOST"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}

                              {linkedLead && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenPitchModal(linkedLead);
                                  }}
                                  className="text-[10px] text-orange-600 font-bold hover:underline flex items-center gap-0.5"
                                >
                                  <Sparkles className="w-2.5 h-2.5" />
                                  <span>Pitch</span>
                                </button>
                              )}
                            </div>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAdvanceDealStage(deal);
                              }}
                              className="p-1 text-slate-400 hover:text-orange-600 hover:bg-orange-50 rounded-md transition-colors cursor-pointer"
                              title="Advance stage"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {colDeals.length === 0 && (
                      <div className="py-8 text-center text-xs text-slate-400">
                        No opportunities in this stage
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TABLE VIEW */}
      {viewMode === 'TABLE' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Opportunity & Client</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4">Product / Format</th>
                  <th className="py-3 px-4">Contract Amount</th>
                  <th className="py-3 px-4">Probability / Weighted</th>
                  <th className="py-3 px-4">Sales Rep</th>
                  <th className="py-3 px-4">Target Close</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredDeals.map((deal) => {
                  const linkedLead = leads.find((l) => l.id === deal.leadId);
                  return (
                    <tr
                      key={deal.id}
                      onClick={() => {
                        if (onSelectOpportunity) onSelectOpportunity(deal);
                        if (linkedLead) onSelectLead(linkedLead);
                      }}
                      className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{deal.title}</div>
                        <div className="text-[11px] text-slate-500">{deal.companyName} • {deal.district}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
                          {deal.stage}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[11px] font-medium text-slate-600">
                        {deal.productService.replace(/_/g, ' ')}
                      </td>
                      <td className="py-3 px-4 font-black text-slate-900">
                        {formatUGX(deal.amountUGX)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">{deal.probability}%</div>
                        <div className="text-[10px] text-amber-600 font-bold">
                          {formatUGX(deal.weightedValueUGX || Math.round((deal.amountUGX * deal.probability) / 100))}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-medium">
                        {deal.assignedSalesperson}
                      </td>
                      <td className="py-3 px-4 text-[11px] text-slate-500">
                        {deal.expectedCloseDate ? new Date(deal.expectedCloseDate).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (linkedLead) onSelectLead(linkedLead);
                          }}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-orange-50 hover:text-orange-600 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* WON ATTRIBUTION MODAL */}
      <WonAttributionModal
        isOpen={!!winModalOpp}
        opportunity={winModalOpp}
        onClose={() => setWinModalOpp(null)}
        onConfirmWon={async (payload) => {
          if (!winModalOpp) return;
          if (onTransitionOpportunityStage) {
            await onTransitionOpportunityStage(winModalOpp.id, 'WON', {
              actualCloseAmountUGX: payload.wonAmountUGX,
              productService: payload.productService,
              broadcastStartDate: payload.broadcastStartDate,
              broadcastEndDate: payload.broadcastEndDate,
              actualCloseDate: new Date().toISOString()
            });
          } else {
            onUpdateLeadStage(winModalOpp.leadId, 'WON');
          }
          setWinModalOpp(null);
        }}
      />

      {/* LOSS INTELLIGENCE MODAL */}
      {lossModalOpp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-xl bg-rose-100 flex items-center justify-center">
                <XCircle className="w-5 h-5 text-rose-700" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">Capture Commercial Loss Intelligence</h3>
                <p className="text-xs text-slate-500">Help Boona FM calibrate rate cards and counter-objections</p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Standardized Loss Reason *</label>
                <select
                  value={lossReasonSelect}
                  onChange={(e) => setLossReasonSelect(e.target.value as StandardLossReason)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800"
                >
                  {STANDARD_LOSS_REASONS.map((lr) => (
                    <option key={lr.key} value={lr.key}>{lr.label} — {lr.description}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Additional Commercial Notes</label>
                <textarea
                  rows={3}
                  placeholder="Details regarding competitor, budget timing, or specific feedback..."
                  value={lossNotesInput}
                  onChange={(e) => setLossNotesInput(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setLossModalOpp(null)}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmLoss}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
              >
                Mark as Lost
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE NEW OPPORTUNITY MODAL */}
      {isAddingOpportunity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4 border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-base">Create Commercial Opportunity</h3>
              <button
                onClick={() => setIsAddingOpportunity(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Target Account / Client *</label>
                <select
                  value={newOppLeadId}
                  onChange={(e) => setNewOppLeadId(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800"
                >
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>{l.companyName} ({l.district})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Opportunity Title *</label>
                <input
                  type="text"
                  placeholder="e.g. Q4 Agricultural Mobilization Radio Campaign"
                  value={newOppTitle}
                  onChange={(e) => setNewOppTitle(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Product / Format</label>
                  <select
                    value={newOppProduct}
                    onChange={(e) => setNewOppProduct(e.target.value as ProductServiceType)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  >
                    {STANDARD_PRODUCT_SERVICES.map((p) => (
                      <option key={p.key} value={p.key}>{p.label.split('(')[0]}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Estimated Value (UGX) *</label>
                  <input
                    type="number"
                    value={newOppAmount}
                    onChange={(e) => setNewOppAmount(Number(e.target.value))}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Initial Stage</label>
                  <select
                    value={newOppStage}
                    onChange={(e) => setNewOppStage(e.target.value as PipelineStage)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  >
                    {PIPELINE_COLUMNS.map((c) => (
                      <option key={c.key} value={c.key}>{c.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Target Close Date</label>
                  <input
                    type="date"
                    value={newOppCloseDate}
                    onChange={(e) => setNewOppCloseDate(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setIsAddingOpportunity(false)}
                className="px-3.5 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveNewOpportunity}
                className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
              >
                Create Deal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
