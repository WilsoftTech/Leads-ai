import React, { useState, useMemo } from 'react';
import {
  Users,
  Search,
  Filter,
  Plus,
  Phone,
  MessageSquare,
  Mail,
  Building2,
  ShieldCheck,
  Archive,
  Edit2,
  Globe,
  UserCheck,
} from 'lucide-react';
import { Contact, Company, DecisionRole } from '../../types';
import { NewContactModal } from '../modals/NewContactModal';

interface ContactsModuleProps {
  contacts: Contact[];
  companies: Company[];
  onAddContact: (contact: Partial<Contact>) => void;
  onUpdateContact: (contactId: string, updates: Partial<Contact>) => void;
  onArchiveContact: (contactId: string) => void;
}

export const ContactsModule: React.FC<ContactsModuleProps> = ({
  contacts,
  companies,
  onAddContact,
  onUpdateContact,
  onArchiveContact,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [companyFilter, setCompanyFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);

  // Filtered contacts
  const filteredContacts = useMemo(() => {
    return contacts.filter((c) => {
      if (c.isArchived !== showArchived) return false;
      if (companyFilter !== 'ALL' && c.companyId !== companyFilter) return false;
      if (roleFilter !== 'ALL' && c.decisionRole !== roleFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = c.name.toLowerCase().includes(q);
        const matchTitle = c.jobTitle.toLowerCase().includes(q);
        const matchPhone = c.phone.includes(q);
        const matchComp = c.companyName?.toLowerCase().includes(q);
        if (!matchName && !matchTitle && !matchPhone && !matchComp) return false;
      }
      return true;
    });
  }, [contacts, showArchived, companyFilter, roleFilter, searchQuery]);

  const activeContacts = contacts.filter((c) => !c.isArchived);
  const decisionMakers = activeContacts.filter((c) => c.decisionRole === 'DECISION_MAKER');

  return (
    <div id="contacts-module-container" className="space-y-6 animate-fade-in pb-10">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Users className="w-6 h-6 text-orange-600" />
            Contact & Decision-Maker Directory
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Stakeholders, managing directors, and marketing leads associated with advertiser accounts.
          </p>
        </div>

        <button
          onClick={() => setIsNewModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Contact
        </button>
      </div>

      {/* Aggregate Metrics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center text-orange-600">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xs font-semibold text-slate-400 uppercase tracking-wider">Total Stakeholders</div>
            <div className="text-xl font-bold text-slate-900">{activeContacts.length}</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-600">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xs font-semibold text-slate-400 uppercase tracking-wider">Decision Makers</div>
            <div className="text-xl font-bold text-slate-900">{decisionMakers.length}</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-2xs font-semibold text-slate-400 uppercase tracking-wider">Linked Enterprises</div>
            <div className="text-xl font-bold text-slate-900">
              {new Set(activeContacts.map((c) => c.companyId).filter(Boolean)).size}
            </div>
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
              placeholder="Search contacts by name, role, company, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-orange-500 focus:outline-hidden text-slate-800"
            />
          </div>

          {/* Company Filter */}
          <select
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
            className="w-full md:w-52 px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-orange-500 focus:outline-hidden bg-white text-slate-700"
          >
            <option value="ALL">All Companies</option>
            {companies
              .filter((c) => !c.isArchived)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>

          {/* Decision Role Filter */}
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full md:w-44 px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-orange-500 focus:outline-hidden bg-white text-slate-700"
          >
            <option value="ALL">All Roles</option>
            <option value="DECISION_MAKER">Decision Maker</option>
            <option value="INFLUENCER">Influencer</option>
            <option value="GATEKEEPER">Gatekeeper</option>
          </select>

          {/* Archived Toggle */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl shrink-0">
            <button
              onClick={() => setShowArchived(false)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                !showArchived ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Active ({activeContacts.length})
            </button>
            <button
              onClick={() => setShowArchived(true)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                showArchived ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Archived ({contacts.length - activeContacts.length})
            </button>
          </div>
        </div>
      </div>

      {/* Contacts Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
                <th className="py-3 px-4">Contact Name & Title</th>
                <th className="py-3 px-4">Associated Company</th>
                <th className="py-3 px-4">Decision Role</th>
                <th className="py-3 px-4">Contact Channels</th>
                <th className="py-3 px-4">Preferred Language</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredContacts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No contacts found matching the specified filters.
                  </td>
                </tr>
              ) : (
                filteredContacts.map((contact) => (
                  <tr key={contact.id} className="hover:bg-orange-50/30 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{contact.name}</div>
                      <div className="text-2xs text-slate-500">{contact.jobTitle}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      {contact.companyName ? (
                        <div className="font-medium text-slate-900 flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-slate-400" />
                          <span>{contact.companyName}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Independent</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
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
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <a
                          href={`tel:${contact.phone}`}
                          className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-2xs font-medium inline-flex items-center gap-1"
                          title="Call"
                        >
                          <Phone className="w-3 h-3 text-slate-500" />
                          {contact.phone}
                        </a>
                        <a
                          href={`https://wa.me/${(contact.whatsapp || contact.phone).replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg"
                          title="WhatsApp Chat"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </a>
                        {contact.email && (
                          <a
                            href={`mailto:${contact.email}`}
                            className="p-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg"
                            title={contact.email}
                          >
                            <Mail className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-2xs text-slate-600 font-medium bg-slate-50 px-2 py-0.5 rounded-md border border-slate-200">
                        {contact.preferredLanguage || 'Runyankore-Rukiga'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {!contact.isArchived ? (
                        <button
                          onClick={() => onArchiveContact(contact.id)}
                          className="text-2xs font-semibold text-slate-400 hover:text-rose-600 transition-colors"
                        >
                          Archive
                        </button>
                      ) : (
                        <span className="text-2xs text-slate-400">Archived</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Contact Modal */}
      <NewContactModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        onAddContact={onAddContact}
        companies={companies}
        existingContacts={contacts}
      />
    </div>
  );
};
