import React, { useState, useEffect } from 'react';
import { X, UserPlus, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Contact, Company, DecisionRole } from '../../types';
import { normalizePhoneNumber } from '../../data/mockData';

interface NewContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddContact: (contact: Partial<Contact>) => void;
  companies?: Company[];
  defaultCompanyId?: string;
  existingContacts?: Contact[];
}

export const NewContactModal: React.FC<NewContactModalProps> = ({
  isOpen,
  onClose,
  onAddContact,
  companies = [],
  defaultCompanyId,
  existingContacts = [],
}) => {
  const [companyId, setCompanyId] = useState(defaultCompanyId || '');
  const [name, setName] = useState('');
  const [jobTitle, setJobTitle] = useState('Managing Director');
  const [phone, setPhone] = useState('+256');
  const [whatsapp, setWhatsapp] = useState('+256');
  const [email, setEmail] = useState('');
  const [decisionRole, setDecisionRole] = useState<DecisionRole>('DECISION_MAKER');
  const [preferredLanguage, setPreferredLanguage] = useState('Runyankore-Rukiga');
  const [notes, setNotes] = useState('');
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  useEffect(() => {
    if (defaultCompanyId) {
      setCompanyId(defaultCompanyId);
    } else if (companies.length > 0 && !companyId) {
      setCompanyId(companies[0].id);
    }
  }, [defaultCompanyId, companies]);

  useEffect(() => {
    if (!phone || phone === '+256') {
      setDuplicateWarning(null);
      return;
    }
    const norm = normalizePhoneNumber(phone);
    if (norm.length >= 7) {
      const match = existingContacts.find((c) => c.normalizedPhone === norm && !c.isArchived);
      if (match) {
        setDuplicateWarning(`Warning: Contact "${match.name}" (${match.companyName}) already has this phone number.`);
      } else {
        setDuplicateWarning(null);
      }
    }
  }, [phone, existingContacts]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;

    const selectedComp = companies.find((c) => c.id === companyId);

    onAddContact({
      companyId: companyId || null,
      companyName: selectedComp?.name || undefined,
      name: name.trim(),
      jobTitle: jobTitle.trim(),
      phone: phone.trim(),
      whatsapp: whatsapp.trim() || phone.trim(),
      email: email.trim() || null,
      decisionRole,
      preferredLanguage,
      notes: notes.trim() || undefined,
    });

    onClose();
    setName('');
    setPhone('+256');
    setWhatsapp('+256');
    setEmail('');
    setNotes('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fade-in">
      <div
        id="new-contact-modal-card"
        className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-100 flex items-center justify-center text-orange-600">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">Add New Contact</h3>
              <p className="text-xs text-slate-500">Record a business decision-maker or key stakeholder</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Associated Company */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Associated Company</label>
            <select
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-hidden bg-white text-slate-800"
            >
              <option value="">-- No Company (Individual) --</option>
              {companies
                .filter((c) => !c.isArchived)
                .map((comp) => (
                  <option key={comp.id} value={comp.id}>
                    {comp.name} ({comp.district})
                  </option>
                ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Contact Name */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Juliet Nimusiima"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-hidden text-slate-800"
              />
            </div>

            {/* Job Title */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Job Title / Designation *</label>
              <input
                type="text"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Marketing Director"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-hidden text-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Phone Number */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Primary Phone Number *</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (whatsapp === '+256' || !whatsapp) {
                    setWhatsapp(e.target.value);
                  }
                }}
                placeholder="+256700000000"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-hidden text-slate-800"
              />
            </div>

            {/* WhatsApp */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">WhatsApp Number</label>
              <input
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="+256700000000"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-hidden text-slate-800"
              />
            </div>
          </div>

          {duplicateWarning && (
            <div className="flex items-start gap-1.5 text-amber-700 bg-amber-50 p-2 rounded-lg border border-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{duplicateWarning}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {/* Email Address */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.co.ug"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-hidden text-slate-800"
              />
            </div>

            {/* Decision Role */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Decision Role *</label>
              <select
                value={decisionRole}
                onChange={(e) => setDecisionRole(e.target.value as DecisionRole)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-hidden bg-white text-slate-800"
              >
                <option value="DECISION_MAKER">Decision Maker (Signs off budget)</option>
                <option value="INFLUENCER">Influencer (Recommends airtime)</option>
                <option value="GATEKEEPER">Gatekeeper (Assistant / Reception)</option>
              </select>
            </div>
          </div>

          {/* Preferred Language */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Preferred Language for Sales Pitch</label>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-hidden bg-white text-slate-800"
            >
              <option value="Runyankore-Rukiga">Runyankore-Rukiga (Primary Western Language)</option>
              <option value="English">English</option>
              <option value="Luganda">Luganda</option>
              <option value="Swahili">Swahili</option>
            </select>
          </div>

          {/* Notes */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Relationship / Pitch Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Best reached in mornings via WhatsApp or direct call."
              className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-hidden text-slate-800"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-semibold shadow-xs flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              Save Contact
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
