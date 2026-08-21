import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Filter, 
  Download, 
  Sparkles, 
  MapPin, 
  Phone, 
  Flame, 
  ThermometerSun,
  Snowflake,
  ChevronRight,
  Plus,
  RefreshCw,
  RotateCw,
  SlidersHorizontal
} from 'lucide-react';
import { Lead, LeadTemperature, PipelineStage, SalesPriority, UserRole } from '../../types';

interface LeadsModuleProps {
  leads: Lead[];
  currentUserRole?: UserRole;
  onSelectLead: (lead: Lead) => void;
  onOpenNewLeadModal: () => void;
  onOpenPitchModal: (lead: Lead) => void;
  onRecalculateScore?: (leadId: string) => Promise<void>;
  onManualOverrideScore?: (leadId: string, score: number, reason: string) => Promise<void>;
  selectedDistrict: string;
  setSelectedDistrict: (d: string) => void;
  districts: string[];
}

export const LeadsModule: React.FC<LeadsModuleProps> = ({
  leads,
  currentUserRole = 'SALES_REP',
  onSelectLead,
  onOpenNewLeadModal,
  onOpenPitchModal,
  onRecalculateScore,
  onManualOverrideScore,
  selectedDistrict,
  setSelectedDistrict,
  districts
}) => {
  const [search, setSearch] = useState('');
  const [selectedIndustry, setSelectedIndustry] = useState<string>('ALL');
  const [selectedTemp, setSelectedTemp] = useState<string>('ALL');
  const [selectedPriority, setSelectedPriority] = useState<string>('ALL');
  const [selectedStage, setSelectedStage] = useState<string>('ALL');
  const [minScore, setMinScore] = useState<number>(0);

  // Extract unique industries
  const industries = useMemo(() => {
    const set = new Set<string>();
    leads.forEach(l => {
      if (l.industry) set.add(l.industry);
    });
    return Array.from(set).sort();
  }, [leads]);

  // Filtered Leads
  const filteredLeads = useMemo(() => {
    return leads.filter(lead => {
      // Search
      const q = search.toLowerCase();
      const matchSearch = !q || 
        lead.companyName.toLowerCase().includes(q) ||
        lead.industry.toLowerCase().includes(q) ||
        lead.district.toLowerCase().includes(q) ||
        lead.contacts.some(c => c.name.toLowerCase().includes(q) || c.phone.includes(q)) ||
        (lead.notes && lead.notes.toLowerCase().includes(q)) ||
        (lead.advertisingTrigger && lead.advertisingTrigger.toLowerCase().includes(q));

      // District
      const matchDistrict = selectedDistrict === 'ALL' || lead.district === selectedDistrict;

      // Industry
      const matchIndustry = selectedIndustry === 'ALL' || lead.industry === selectedIndustry;

      // Temperature (Strict 3-Tier)
      const matchTemp = selectedTemp === 'ALL' || lead.temperature === selectedTemp;

      // Priority
      const matchPriority = selectedPriority === 'ALL' || lead.salesPriority === selectedPriority;

      // Stage
      const matchStage = selectedStage === 'ALL' || lead.pipelineStage === selectedStage;

      // Score
      const matchScore = lead.score.totalScore >= minScore;

      return matchSearch && matchDistrict && matchIndustry && matchTemp && matchPriority && matchStage && matchScore;
    });
  }, [leads, search, selectedDistrict, selectedIndustry, selectedTemp, selectedPriority, selectedStage, minScore]);

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['Company', 'Industry', 'District', 'Region', 'Phone', 'Stage', 'Score', 'Temperature', 'Sales Priority', 'Next Action', 'Opportunity UGX', 'Notes'];
    const rows = filteredLeads.map(l => [
      `"${l.companyName}"`,
      `"${l.industry}"`,
      `"${l.district}"`,
      `"${l.region || ''}"`,
      `"${l.phone}"`,
      `"${l.pipelineStage}"`,
      l.score.totalScore,
      `"${l.temperature}"`,
      `"${l.salesPriority || 'LOW'}"`,
      `"${l.recommendedNextAction?.label || ''}"`,
      l.estimatedOpportunityUGX,
      `"${(l.notes || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `boona_sales_leads_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getTemperatureBadge = (temp: LeadTemperature, score: number) => {
    if (temp === 'HOT' || score >= 80) {
      return (
        <span className="inline-flex items-center gap-1 bg-rose-100 text-rose-800 text-[10px] font-bold px-2 py-0.5 rounded-md">
          <Flame className="w-3 h-3 text-rose-600 fill-rose-600" />
          <span>HOT ({score})</span>
        </span>
      );
    }
    if (temp === 'WARM' || (score >= 60 && score < 80)) {
      return (
        <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-900 text-[10px] font-bold px-2 py-0.5 rounded-md">
          <ThermometerSun className="w-3 h-3 text-amber-600" />
          <span>WARM ({score})</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded-md">
        <Snowflake className="w-3 h-3 text-slate-400" />
        <span>COLD ({score})</span>
      </span>
    );
  };

  const getPriorityBadge = (priority?: SalesPriority) => {
    switch (priority) {
      case 'HIGH':
        return <span className="text-[10px] font-black bg-rose-600 text-white px-2 py-0.5 rounded">HIGH</span>;
      case 'MEDIUM':
        return <span className="text-[10px] font-bold bg-amber-500 text-white px-2 py-0.5 rounded">MEDIUM</span>;
      case 'LOW':
      default:
        return <span className="text-[10px] font-medium bg-slate-200 text-slate-700 px-2 py-0.5 rounded">LOW</span>;
    }
  };

  const getStageBadgeColor = (stage: string) => {
    switch (stage) {
      case 'QUALIFIED': return 'bg-blue-100 text-blue-700';
      case 'CONTACTED': return 'bg-indigo-100 text-indigo-700';
      case 'RESPONDED': return 'bg-cyan-100 text-cyan-700';
      case 'MEETING': return 'bg-purple-100 text-purple-700';
      case 'PROPOSAL': return 'bg-amber-100 text-amber-700';
      case 'NEGOTIATION': return 'bg-orange-100 text-orange-700';
      case 'WON': return 'bg-green-100 text-green-700';
      case 'LOST': return 'bg-slate-100 text-slate-600';
      case 'RENEWAL': return 'bg-emerald-100 text-emerald-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  const formatUGX = (val: number) => {
    if (!val) return 'UGX 0';
    if (val >= 1000000000) return `UGX ${(val / 1000000000).toFixed(1)}B`;
    if (val >= 1000000) return `UGX ${(val / 1000000).toFixed(1)}M`;
    return `UGX ${val.toLocaleString()}`;
  };

  return (
    <div id="leads-module-container" className="space-y-4">
      {/* Top Filter Bento Card */}
      <div className="bg-white p-4.5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Search bar */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter leads by business name, phone, notes, triggers..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
            />
          </div>

          {/* Quick actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={onOpenNewLeadModal}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Lead</span>
            </button>
          </div>
        </div>

        {/* Multi-Filters row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2 border-t border-slate-100 text-xs">
          {/* District */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">District</label>
            <select
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 font-medium focus:outline-hidden"
            >
              <option value="ALL">All Districts</option>
              {districts.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {/* Industry */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Industry</label>
            <select
              value={selectedIndustry}
              onChange={(e) => setSelectedIndustry(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 font-medium focus:outline-hidden"
            >
              <option value="ALL">All Industries</option>
              {industries.map(ind => (
                <option key={ind} value={ind}>{ind}</option>
              ))}
            </select>
          </div>

          {/* Priority */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Sales Priority</label>
            <select
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 font-medium focus:outline-hidden"
            >
              <option value="ALL">All Priorities</option>
              <option value="HIGH">High Priority</option>
              <option value="MEDIUM">Medium Priority</option>
              <option value="LOW">Low Priority</option>
            </select>
          </div>

          {/* Temperature (Strict 3-Tier) */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Temperature</label>
            <select
              value={selectedTemp}
              onChange={(e) => setSelectedTemp(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 font-medium focus:outline-hidden"
            >
              <option value="ALL">All Tiers</option>
              <option value="HOT">HOT (80-100)</option>
              <option value="WARM">WARM (60-79)</option>
              <option value="COLD">COLD (0-59)</option>
            </select>
          </div>

          {/* Stage */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Pipeline Stage</label>
            <select
              value={selectedStage}
              onChange={(e) => setSelectedStage(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 font-medium focus:outline-hidden"
            >
              <option value="ALL">All Stages</option>
              <option value="NEW">NEW</option>
              <option value="QUALIFIED">QUALIFIED</option>
              <option value="CONTACTED">CONTACTED</option>
              <option value="RESPONDED">RESPONDED</option>
              <option value="MEETING">MEETING</option>
              <option value="PROPOSAL">PROPOSAL</option>
              <option value="NEGOTIATION">NEGOTIATION</option>
              <option value="WON">WON</option>
              <option value="LOST">LOST</option>
            </select>
          </div>

          {/* Min Score Filter */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
              Min Score: {minScore}
            </label>
            <input
              type="range"
              min="0"
              max="90"
              step="10"
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
              className="w-full accent-orange-600 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Leads Table Bento Container */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-900">{filteredLeads.length} Leads Displayed</span>
            <span className="text-slate-400">|</span>
            <span className="text-slate-500">Boona FM Regional Coverage Base</span>
          </div>
          <div className="text-slate-400">
            Click any row to open 7-Dimension Score Breakdown & Score History
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 text-[11px] uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-5 py-3 font-semibold">Company & Contact</th>
                <th className="px-5 py-3 font-semibold">Industry</th>
                <th className="px-5 py-3 font-semibold">District</th>
                <th className="px-5 py-3 font-semibold">Score & Temp</th>
                <th className="px-5 py-3 font-semibold">Sales Priority</th>
                <th className="px-5 py-3 font-semibold">Stage</th>
                <th className="px-5 py-3 font-semibold">Est. Deal Value</th>
                <th className="px-5 py-3 font-semibold text-right">Quick Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLeads.map((lead) => (
                <tr
                  key={lead.id}
                  onClick={() => onSelectLead(lead)}
                  className="hover:bg-orange-50/40 transition-colors cursor-pointer group"
                >
                  <td className="px-5 py-3.5">
                    <div className="font-bold text-slate-900 group-hover:text-orange-700 transition-colors">
                      {lead.companyName}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                      <span>{lead.contacts[0]?.name || 'Commercial Desk'}</span>
                      {lead.phone && (
                        <span className="text-[11px] text-slate-400 flex items-center gap-0.5">
                          <Phone className="w-2.5 h-2.5" />
                          {lead.phone}
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-5 py-3.5">
                    <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                      {lead.industry}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 text-xs text-slate-600">
                    <div className="flex items-center gap-1 font-medium text-slate-800">
                      <MapPin className="w-3 h-3 text-orange-600" />
                      <span>{lead.district}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate max-w-[140px]">{lead.location}</div>
                  </td>

                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-1.5">
                      {getTemperatureBadge(lead.temperature, lead.score.totalScore)}
                      {lead.score.isManualOverride && (
                        <span className="text-[9px] font-bold text-amber-700 bg-amber-50 px-1 py-0.2 rounded">
                          Override
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-1.5">
                      {getPriorityBadge(lead.salesPriority)}
                    </div>
                  </td>

                  <td className="px-5 py-3.5">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${getStageBadgeColor(lead.pipelineStage)}`}>
                      {lead.pipelineStage}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 font-bold text-slate-800 text-xs">
                    {formatUGX(lead.estimatedOpportunityUGX)}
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
                      className="text-slate-400 hover:text-slate-800 p-1"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}

              {filteredLeads.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-400 text-sm">
                    No leads found matching current filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
