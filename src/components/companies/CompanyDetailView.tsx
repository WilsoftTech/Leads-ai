import React, { useState } from 'react';
import {
  Building2,
  MapPin,
  Globe,
  Coins,
  Users,
  Target,
  ArrowLeft,
  Phone,
  MessageSquare,
  Mail,
  Plus,
  Archive,
  Edit2,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { Company, Contact, Lead, Activity } from '../../types';

interface CompanyDetailViewProps {
  company: Company;
  contacts: Contact[];
  leads: Lead[];
  activities: Activity[];
  onBack: () => void;
  onAddContact: (companyId: string) => void;
  onAddLeadForCompany: (company: Company) => void;
  onSelectLead: (lead: Lead) => void;
  onArchiveCompany: (companyId: string) => void;
  onEditCompany: (company: Company) => void;
  onArchiveContact: (contactId: string) => void;
}

export const CompanyDetailView: React.FC<CompanyDetailViewProps> = ({
  company,
  contacts,
  leads,
  activities,
  onBack,
  onAddContact,
  onAddLeadForCompany,
  onSelectLead,
  onArchiveCompany,
  onEditCompany,
  onArchiveContact,
}) => {
  const [activeTab, setActiveTab] = useState<'contacts' | 'leads' | 'activities'>('contacts');

  const companyContacts = contacts.filter((c) => c.companyId === company.id && !c.isArchived);
  const companyLeads = leads.filter(
    (l) => (l.companyId === company.id || l.companyName.toLowerCase() === company.name.toLowerCase()) && !l.isArchived
  );
  const companyActivities = activities.filter(
    (a) => a.companyId === company.id || companyLeads.some((l) => l.id === a.leadId)
  );

  return (
    <div id="company-detail-view" className="space-y-6 animate-fade-in pb-10">
      {/* Top Back Navigation & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 bg-white px-3.5 py-2 rounded-xl border border-slate-200 shadow-xs hover:border-slate-300 transition-all cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Companies
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onEditCompany(company)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-white px-3.5 py-2 rounded-xl border border-slate-200 shadow-xs hover:bg-slate-50 cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" />
            Edit Company
          </button>
          {!company.isArchived && (
            <button
              onClick={() => onArchiveCompany(company.id)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 bg-rose-50 px-3.5 py-2 rounded-xl border border-rose-200 hover:bg-rose-100 cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              Archive Company
            </button>
          )}
        </div>
      </div>

      {/* Main Profile Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-orange-500 text-white flex items-center justify-center font-bold text-2xl shadow-xs shrink-0">
              {company.name.charAt(0)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl md:text-2xl font-bold text-slate-900">{company.name}</h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-orange-100 text-orange-800 border border-orange-200">
                  {company.industry}
                </span>
                {company.isArchived && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200">
                    Archived
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-slate-600">
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-slate-400" />
                  <span>
                    {company.headquarters || company.district}, {company.district} ({company.region})
                  </span>
                </div>
                {company.website && (
                  <a
                    href={company.website.startsWith('http') ? company.website : `https://${company.website}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-orange-600 hover:underline"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>{company.website}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200/80">
            <div>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Est. Annual Ad Budget</div>
              <div className="text-lg font-bold text-slate-900 flex items-center gap-1 mt-0.5">
                <Coins className="w-4 h-4 text-amber-500" />
                <span>
                  {company.annualBudgetEstUGX
                    ? `UGX ${company.annualBudgetEstUGX.toLocaleString()}`
                    : 'Not specified'}
                </span>
              </div>
            </div>
            <div className="h-8 w-px bg-slate-200" />
            <div>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Contacts</div>
              <div className="text-lg font-bold text-slate-900 mt-0.5">{companyContacts.length}</div>
            </div>
            <div className="h-8 w-px bg-slate-200" />
            <div>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Leads</div>
              <div className="text-lg font-bold text-slate-900 mt-0.5">{companyLeads.length}</div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 mt-6 pt-4 border-t border-slate-100">
          <button
            onClick={() => setActiveTab('contacts')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'contacts'
                ? 'bg-orange-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4" />
            Contacts ({companyContacts.length})
          </button>
          <button
            onClick={() => setActiveTab('leads')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'leads'
                ? 'bg-orange-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Target className="w-4 h-4" />
            Leads & Pipeline ({companyLeads.length})
          </button>
          <button
            onClick={() => setActiveTab('activities')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'activities'
                ? 'bg-orange-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            Activity History ({companyActivities.length})
          </button>
        </div>
      </div>

      {/* Tab 1: Contacts */}
      {activeTab === 'contacts' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Registered Contacts & Decision Makers</h2>
            <button
              onClick={() => onAddContact(company.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Contact
            </button>
          </div>

          {companyContacts.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center border border-slate-200">
              <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">No contacts registered yet</p>
              <p className="text-xs text-slate-500 mt-1">Add key stakeholders or decision makers for this company.</p>
              <button
                onClick={() => onAddContact(company.id)}
                className="mt-4 px-4 py-2 bg-orange-600 text-white rounded-xl text-xs font-semibold"
              >
                Add First Contact
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {companyContacts.map((contact) => (
                <div
                  key={contact.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs hover:border-slate-300 transition-all space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{contact.name}</div>
                      <div className="text-xs text-slate-500">{contact.jobTitle}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-2xs font-semibold ${
                        contact.decisionRole === 'DECISION_MAKER'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : contact.decisionRole === 'INFLUENCER'
                          ? 'bg-blue-100 text-blue-800 border border-blue-200'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}
                    >
                      {contact.decisionRole === 'DECISION_MAKER'
                        ? 'Decision Maker'
                        : contact.decisionRole === 'INFLUENCER'
                        ? 'Influencer'
                        : 'Gatekeeper'}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Phone:</span>
                      <span className="font-medium text-slate-900">{contact.phone}</span>
                    </div>
                    {contact.email && (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Email:</span>
                        <span className="font-medium text-slate-900">{contact.email}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Preferred Language:</span>
                      <span className="font-medium text-slate-900">{contact.preferredLanguage || 'Runyankore-Rukiga'}</span>
                    </div>
                    {contact.notes && (
                      <p className="text-2xs text-slate-500 italic pt-1">{contact.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <a
                        href={`tel:${contact.phone}`}
                        className="p-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg text-xs flex items-center gap-1 font-semibold"
                        title="Call Contact"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        Call
                      </a>
                      <a
                        href={`https://wa.me/${(contact.whatsapp || contact.phone).replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg text-xs flex items-center gap-1 font-semibold"
                        title="WhatsApp Chat"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        WhatsApp
                      </a>
                    </div>
                    <button
                      onClick={() => onArchiveContact(contact.id)}
                      className="text-2xs text-slate-400 hover:text-rose-600"
                    >
                      Archive
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Leads & Pipeline */}
      {activeTab === 'leads' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Commercial Opportunities & Radio Campaigns</h2>
            <button
              onClick={() => onAddLeadForCompany(company)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Lead
            </button>
          </div>

          {companyLeads.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center border border-slate-200">
              <Target className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">No active leads for this company</p>
              <p className="text-xs text-slate-500 mt-1">Open a new advertising opportunity on Boona 91.8 FM.</p>
              <button
                onClick={() => onAddLeadForCompany(company)}
                className="mt-4 px-4 py-2 bg-orange-600 text-white rounded-xl text-xs font-semibold"
              >
                Create First Lead
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {companyLeads.map((lead) => (
                <div
                  key={lead.id}
                  onClick={() => onSelectLead(lead)}
                  className="bg-white rounded-2xl p-4 border border-slate-200 hover:border-orange-300 hover:shadow-md transition-all cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">
                        {lead.advertisingObjective || `${lead.companyName} Campaign`}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-2xs font-semibold ${
                          lead.status === 'NEW'
                            ? 'bg-blue-100 text-blue-800'
                            : lead.status === 'QUALIFIED'
                            ? 'bg-amber-100 text-amber-800'
                            : lead.status === 'CONTACTED'
                            ? 'bg-purple-100 text-purple-800'
                            : lead.status === 'RESPONDED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {lead.status}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-2xs font-semibold ${
                          lead.temperature === 'HOT'
                            ? 'bg-rose-100 text-rose-800'
                            : lead.temperature === 'WARM'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {lead.temperature} ({lead.score.totalScore}/100)
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      Assigned to: <span className="font-medium text-slate-700">{lead.assignedSalesperson}</span> •
                      Target Market: <span className="font-medium text-slate-700">{lead.district}</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-2xs font-semibold text-slate-400 uppercase tracking-wider">Opportunity Value</div>
                    <div className="text-base font-bold text-emerald-600">
                      UGX {lead.estimatedOpportunityUGX.toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Activities */}
      {activeTab === 'activities' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">Communication & Activity Log</h2>
          {companyActivities.length === 0 ? (
            <p className="text-xs text-slate-500">No activity recorded for this company yet.</p>
          ) : (
            <div className="space-y-4 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-slate-200">
              {companyActivities.map((act) => (
                <div key={act.id} className="relative flex items-start gap-4 pl-8">
                  <div className="absolute left-2 top-1.5 w-3 h-3 rounded-full bg-orange-500 ring-4 ring-white" />
                  <div className="flex-1 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{act.subject}</span>
                      <span className="text-2xs text-slate-400">
                        {new Date(act.performedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-slate-600">{act.description}</p>
                    <div className="text-2xs text-slate-500 pt-1">
                      Logged by <span className="font-medium">{act.performedBy}</span>
                      {act.outcome && ` • Outcome: ${act.outcome}`}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
