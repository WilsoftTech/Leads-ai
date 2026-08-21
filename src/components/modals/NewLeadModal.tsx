import React, { useState, useMemo } from 'react';
import { X, Plus, ShieldCheck, Sparkles } from 'lucide-react';
import { Lead } from '../../types';
import { calculateDeterministicScore, getTemperatureFromScore } from '../../utils/scoringEngine';

interface NewLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddLead: (lead: Lead) => void;
}

export const NewLeadModal: React.FC<NewLeadModalProps> = ({
  isOpen,
  onClose,
  onAddLead
}) => {
  if (!isOpen) return null;

  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('Agribusiness');
  const [district, setDistrict] = useState('Mbarara');
  const [location, setLocation] = useState('');
  const [phone, setPhone] = useState('+256');
  const [contactName, setContactName] = useState('');
  const [jobTitle, setJobTitle] = useState('Managing Director');
  const [estimatedUGX, setEstimatedUGX] = useState(4500000);
  const [notes, setNotes] = useState('');
  const [assignedSalesperson, setAssignedSalesperson] = useState('Willis K.');

  // Live score calculation
  const liveScore = useMemo(() => {
    return calculateDeterministicScore({
      companyName,
      industry,
      location: location || district,
      district,
      phone,
      notes,
      contactsCount: contactName ? 1 : 0
    });
  }, [companyName, industry, location, district, phone, notes, contactName]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) return;

    const newLead: Lead = {
      id: `lead_${Date.now()}`,
      companyName,
      industry,
      location: location || `${district} Town`,
      district,
      region: district.toLowerCase() === 'kampala' ? 'Central (Kampala Route)' : 'Western Uganda',
      phone,
      contacts: [
        {
          id: `c_${Date.now()}`,
          name: contactName || 'Commercial Contact',
          jobTitle: jobTitle || 'Manager',
          phone,
          whatsapp: phone,
          decisionRole: 'DECISION_MAKER',
          preferredLanguage: district.toLowerCase() === 'kampala' ? 'English' : 'Runyankore-Rukiga'
        }
      ],
      source: 'MANUAL_IMPORT',
      status: 'NEW',
      pipelineStage: 'NEW',
      temperature: getTemperatureFromScore(liveScore.totalScore),
      score: liveScore,
      estimatedOpportunityUGX: Number(estimatedUGX) || 3500000,
      assignedSalesperson,
      notes,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    onAddLead(newLead);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fade-in">
      <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-bold text-slate-900 text-base">Add New Advertising Prospect</h3>
            <p className="text-xs text-slate-500">Live 7-dimension scoring preview calculated as you type</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          
          {/* Live Score Preview Banner */}
          <div className="p-3.5 bg-orange-50/80 rounded-xl border border-orange-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-orange-600" />
              <div>
                <span className="font-bold text-orange-900 block">Deterministic Score Preview</span>
                <span className="text-[11px] text-orange-800">
                  {liveScore.evidence[0] || 'Awaiting inputs'}
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-orange-600">{liveScore.totalScore}</span>
              <span className="text-xs font-bold text-orange-400">/100</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Company / Enterprise Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Mbarara Agri-Pro Processors"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-medium"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Industry Vertical</label>
              <select
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-medium"
              >
                <option value="Agribusiness">Agribusiness & Farming</option>
                <option value="FMCG">FMCG & Consumer Goods</option>
                <option value="Telecom">Telecom & FinTech</option>
                <option value="Banking">Banking & SACCOs</option>
                <option value="Education">Education & Schools</option>
                <option value="Healthcare">Healthcare & Clinics</option>
                <option value="Beverage">Beverage & Brewery</option>
                <option value="Hospitality">Hospitality & Tourism</option>
                <option value="Retail">Retail & Hardware</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">District (Western UG / Route)</label>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-medium"
              >
                <option value="Mbarara">Mbarara</option>
                <option value="Bushenyi">Bushenyi</option>
                <option value="Rukungiri">Rukungiri</option>
                <option value="Ntungamo">Ntungamo</option>
                <option value="Kabale">Kabale</option>
                <option value="Fort Portal">Fort Portal</option>
                <option value="Kasese">Kasese</option>
                <option value="Sheema">Sheema</option>
                <option value="Ibanda">Ibanda</option>
                <option value="Isingiro">Isingiro</option>
                <option value="Kampala">Kampala (Corporate Route)</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Specific Location / Street</label>
              <input
                type="text"
                placeholder="e.g. High Street, Ishaka Junction"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Primary Phone / WhatsApp</label>
              <input
                type="text"
                placeholder="+2567..."
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-medium"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Contact Person Name</label>
              <input
                type="text"
                placeholder="e.g. Grace Tumusiime"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Est. Budget (UGX)</label>
              <input
                type="number"
                step="500000"
                value={estimatedUGX}
                onChange={(e) => setEstimatedUGX(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Commercial Notes / Campaign Triggers</label>
            <textarea
              rows={2}
              placeholder="e.g., Launching new retail branch, upcoming harvest season mobilization, school admissions intake..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              Save Prospect
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
