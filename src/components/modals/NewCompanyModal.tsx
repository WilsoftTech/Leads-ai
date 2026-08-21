import React, { useState, useEffect } from 'react';
import { X, Building2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Company } from '../../types';
import { normalizeCompanyName } from '../../data/mockData';

interface NewCompanyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddCompany: (company: Partial<Company>) => void;
  existingCompanies?: Company[];
}

export const NewCompanyModal: React.FC<NewCompanyModalProps> = ({
  isOpen,
  onClose,
  onAddCompany,
  existingCompanies = [],
}) => {
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('Agribusiness');
  const [headquarters, setHeadquarters] = useState('');
  const [district, setDistrict] = useState('Mbarara');
  const [region, setRegion] = useState('Western Uganda');
  const [website, setWebsite] = useState('');
  const [annualBudgetEstUGX, setAnnualBudgetEstUGX] = useState<number | ''>(25000000);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  useEffect(() => {
    if (!name.trim()) {
      setDuplicateWarning(null);
      return;
    }
    const norm = normalizeCompanyName(name);
    const match = existingCompanies.find((c) => c.normalizedName === norm && !c.isArchived);
    if (match) {
      setDuplicateWarning(`Warning: A company named "${match.name}" already exists in ${match.district || 'the CRM'}.`);
    } else {
      setDuplicateWarning(null);
    }
  }, [name, existingCompanies]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    onAddCompany({
      name: name.trim(),
      industry,
      headquarters: headquarters.trim() || `${district} Town`,
      district,
      region,
      website: website.trim() || null,
      annualBudgetEstUGX: typeof annualBudgetEstUGX === 'number' ? annualBudgetEstUGX : null,
    });

    onClose();
    setName('');
    setHeadquarters('');
    setWebsite('');
  };

  const industries = [
    'Agribusiness',
    'FMCG',
    'Healthcare',
    'Education',
    'Banking',
    'Telecom',
    'Hospitality',
    'Beverage',
    'Retail',
    'Construction',
    'Energy',
    'Transport',
    'General',
  ];

  const districts = [
    'Mbarara',
    'Bushenyi',
    'Kabale',
    'Rukungiri',
    'Kasese',
    'Fort Portal',
    'Ntungamo',
    'Sheema',
    'Isingiro',
    'Ibanda',
    'Kisoro',
    'Rubirizi',
    'Mitooma',
    'Kanungu',
    'Kampala',
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fade-in">
      <div
        id="new-company-modal-card"
        className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-orange-100 flex items-center justify-center text-orange-600">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">Add New Company</h3>
              <p className="text-xs text-slate-500">Register advertiser or corporate prospect</p>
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
          {/* Company Name */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Company / Organization Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ankole Coffee Roasters Ltd"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-hidden text-slate-800"
            />
            {duplicateWarning && (
              <div className="mt-1.5 flex items-start gap-1.5 text-amber-700 bg-amber-50 p-2 rounded-lg border border-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{duplicateWarning}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Industry */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Industry Sector *</label>
              <select
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-hidden bg-white text-slate-800"
              >
                {industries.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </select>
            </div>

            {/* Primary District */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Primary District *</label>
              <select
                value={district}
                onChange={(e) => {
                  setDistrict(e.target.value);
                  if (e.target.value.toLowerCase() === 'kampala') {
                    setRegion('Central (Kampala Route)');
                  } else {
                    setRegion('Western Uganda');
                  }
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-hidden bg-white text-slate-800"
              >
                {districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Headquarters / Physical Address */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Physical Location / HQ</label>
              <input
                type="text"
                value={headquarters}
                onChange={(e) => setHeadquarters(e.target.value)}
                placeholder="e.g. High Street, Mbarara"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-hidden text-slate-800"
              />
            </div>

            {/* Region */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Region</label>
              <input
                type="text"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-hidden bg-slate-50 text-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Website */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Website URL</label>
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://example.co.ug"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-hidden text-slate-800"
              />
            </div>

            {/* Annual Est Budget (UGX) */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Est. Annual Ad Budget (UGX)</label>
              <input
                type="number"
                step={500000}
                value={annualBudgetEstUGX}
                onChange={(e) => setAnnualBudgetEstUGX(e.target.value ? Number(e.target.value) : '')}
                placeholder="e.g. 25000000"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:outline-hidden text-slate-800"
              />
            </div>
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
              Create Company
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
