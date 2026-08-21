import React, { useState, useMemo } from 'react';
import {
  Building2,
  Search,
  Filter,
  Plus,
  MapPin,
  Globe,
  Coins,
  Users,
  ChevronRight,
  Archive,
  Edit2,
  ExternalLink,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { Company, Contact, Lead, Activity } from '../../types';
import { NewCompanyModal } from '../modals/NewCompanyModal';
import { CompanyDetailView } from './CompanyDetailView';

interface CompaniesModuleProps {
  companies: Company[];
  contacts: Contact[];
  leads: Lead[];
  activities: Activity[];
  onAddCompany: (company: Partial<Company>) => void;
  onUpdateCompany: (companyId: string, updates: Partial<Company>) => void;
  onArchiveCompany: (companyId: string) => void;
  onAddContact: (contact: Partial<Contact>) => void;
  onArchiveContact: (contactId: string) => void;
  onAddLead: (lead: Partial<Lead>) => void;
  onSelectLead: (lead: Lead) => void;
}

export const CompaniesModule: React.FC<CompaniesModuleProps> = ({
  companies,
  contacts,
  leads,
  activities,
  onAddCompany,
  onUpdateCompany,
  onArchiveCompany,
  onAddContact,
  onArchiveContact,
  onAddLead,
  onSelectLead,
}) => {
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [industryFilter, setIndustryFilter] = useState('ALL');
  const [districtFilter, setDistrictFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);

  // Quick helper for contact/lead counts
  const companyStats = useMemo(() => {
    const map = new Map<string, { contacts: number; leads: number }>();
    companies.forEach((c) => {
      const compContacts = contacts.filter((ct) => ct.companyId === c.id && !ct.isArchived).length;
      const compLeads = leads.filter(
        (l) => (l.companyId === c.id || l.companyName.toLowerCase() === c.name.toLowerCase()) && !l.isArchived
      ).length;
      map.set(c.id, { contacts: compContacts, leads: compLeads });
    });
    return map;
  }, [companies, contacts, leads]);

  // Filtered companies
  const filteredCompanies = useMemo(() => {
    return companies.filter((c) => {
      if (c.isArchived !== showArchived) return false;
      if (industryFilter !== 'ALL' && c.industry !== industryFilter) return false;
      if (districtFilter !== 'ALL' && c.district !== districtFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = c.name.toLowerCase().includes(q);
        const matchDist = c.district?.toLowerCase().includes(q);
        const matchInd = c.industry?.toLowerCase().includes(q);
        if (!matchName && !matchDist && !matchInd) return false;
      }
      return true;
    });
  }, [companies, showArchived, industryFilter, districtFilter, searchQuery]);

  // Selected company object
  const selectedCompany = companies.find((c) => c.id === selectedCompanyId);

  // Unique lists for filters
  const industries = Array.from(new Set(companies.map((c) => c.industry))).filter(Boolean);
  const districts = Array.from(new Set(companies.map((c) => c.district))).filter(Boolean);

  // Aggregates
  const activeCompanies = companies.filter((c) => !c.isArchived);
  const totalBudgetUGX = activeCompanies.reduce((acc, c) => acc + (c.annualBudgetEstUGX || 0), 0);

  if (selectedCompany) {
    return (
      <CompanyDetailView
        company={selectedCompany}
        contacts={contacts}
        leads={leads}
        activities={activities}
        onBack={() => setSelectedCompanyId(null)}
        onAddContact={(cid) => {
          // Open new contact flow
        }}
        onAddLeadForCompany={(comp) => {
          onAddLead({
            companyId: comp.id,
            companyName: comp.name,
            industry: comp.industry,
            district: comp.district,
            location: comp.headquarters || `${comp.district} Town`,
          });
        }}
        onSelectLead={onSelectLead}
        onArchiveCompany={(cid) => {
          onArchiveCompany(cid);
          setSelectedCompanyId(null);
        }}
        onEditCompany={(comp) => setEditingCompany(comp)}
        onArchiveContact={onArchiveContact}
      />
    );
  }

  return (
    <div id="companies-module-container" className="space-y-6 animate-fade-in pb-10">
      {/* Top Banner & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Building2 className="w-6 h-6 text-orange-600" />
            Company & Advertiser Directory
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage corporate advertisers, SACCOs, agribusinesses, and regional enterprises in Western Uganda.
          </p>
        </div>

        <button
          onClick={() => setIsNewModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Company
        </button>
      </div>

      {/* Aggregate Metrics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center text-orange-600">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xs font-semibold text-slate-400 uppercase tracking-wider">Active Enterprises</div>
            <div className="text-xl font-bold text-slate-900">{activeCompanies.length}</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-600">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xs font-semibold text-slate-400 uppercase tracking-wider">Tracked Ad Budgets</div>
            <div className="text-xl font-bold text-slate-900">
              UGX {(totalBudgetUGX / 1000000).toFixed(0)}M
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xs font-semibold text-slate-400 uppercase tracking-wider">Districts Covered</div>
            <div className="text-xl font-bold text-slate-900">{districts.length} Regions</div>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search companies by name, district, or sector..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-orange-500 focus:outline-hidden text-slate-800"
            />
          </div>

          {/* Industry Filter */}
          <select
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
            className="w-full md:w-44 px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-orange-500 focus:outline-hidden bg-white text-slate-700"
          >
            <option value="ALL">All Industries</option>
            {industries.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>

          {/* District Filter */}
          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="w-full md:w-44 px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-orange-500 focus:outline-hidden bg-white text-slate-700"
          >
            <option value="ALL">All Districts</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          {/* Archived Toggle */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl shrink-0">
            <button
              onClick={() => setShowArchived(false)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                !showArchived ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Active ({activeCompanies.length})
            </button>
            <button
              onClick={() => setShowArchived(true)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                showArchived ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Archived ({companies.length - activeCompanies.length})
            </button>
          </div>
        </div>
      </div>

      {/* Companies Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
                <th className="py-3 px-4">Company Name</th>
                <th className="py-3 px-4">Industry</th>
                <th className="py-3 px-4">District / HQ</th>
                <th className="py-3 px-4">Est. Ad Budget</th>
                <th className="py-3 px-4 text-center">Contacts</th>
                <th className="py-3 px-4 text-center">Leads</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredCompanies.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No companies found matching the specified filters.
                  </td>
                </tr>
              ) : (
                filteredCompanies.map((company) => {
                  const stats = companyStats.get(company.id) || { contacts: 0, leads: 0 };
                  return (
                    <tr
                      key={company.id}
                      onClick={() => setSelectedCompanyId(company.id)}
                      className="hover:bg-orange-50/40 transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 flex items-center gap-2 group-hover:text-orange-600 transition-colors">
                          <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center font-bold text-xs shrink-0">
                            {company.name.charAt(0)}
                          </div>
                          <span>{company.name}</span>
                        </div>
                        {company.website && (
                          <div className="text-2xs text-slate-400 pl-9 truncate max-w-xs">{company.website}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-full text-2xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                          {company.industry}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1 font-medium text-slate-900">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span>{company.district}</span>
                        </div>
                        <div className="text-2xs text-slate-400">{company.headquarters || `${company.district} Town`}</div>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {company.annualBudgetEstUGX
                          ? `UGX ${company.annualBudgetEstUGX.toLocaleString()}`
                          : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-slate-700 font-bold text-xs">
                          {stats.contacts}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-orange-100 text-orange-700 font-bold text-xs">
                          {stats.leads}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1 text-slate-400 group-hover:text-orange-600 font-semibold text-xs">
                          View
                          <ChevronRight className="w-4 h-4" />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Company Modal */}
      <NewCompanyModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        onAddCompany={onAddCompany}
        existingCompanies={companies}
      />
    </div>
  );
};
