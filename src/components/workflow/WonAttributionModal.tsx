import React, { useState } from 'react';
import { 
  Trophy, 
  Sparkles, 
  DollarSign, 
  Calendar, 
  Radio, 
  CheckCircle2, 
  AlertCircle, 
  X, 
  TrendingUp, 
  MapPin, 
  Award,
  FileCheck
} from 'lucide-react';
import { Opportunity, Lead, ProductServiceType } from '../../types';
import { formatUGX, STANDARD_PRODUCT_SERVICES } from '../../utils/salesIntelligenceEngine';

interface WonAttributionModalProps {
  isOpen: boolean;
  opportunity: Opportunity | null;
  lead?: Lead | null;
  onClose: () => void;
  onConfirmWon: (payload: {
    opportunityId: string;
    wonAmountUGX: number;
    broadcastStartDate?: string;
    broadcastEndDate?: string;
    slotsPerDay?: number;
    productService?: ProductServiceType;
    notes?: string;
  }) => Promise<void>;
}

export const WonAttributionModal: React.FC<WonAttributionModalProps> = ({
  isOpen,
  opportunity,
  lead,
  onClose,
  onConfirmWon
}) => {
  if (!isOpen || !opportunity) return null;

  const [wonAmount, setWonAmount] = useState<number>(opportunity.amountUGX || 3500000);
  const [productService, setProductService] = useState<ProductServiceType>(opportunity.productService || 'SPOT_CAMPAIGN');
  
  const todayIso = new Date().toISOString().slice(0, 10);
  const nextMonthIso = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(nextMonthIso);
  const [slotsPerDay, setSlotsPerDay] = useState<number>(4);
  const [notes, setNotes] = useState(`Official advertising contract signed for ${opportunity.companyName}. Broadcast schedule approved.`);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Quota & impact preview calculations
  const repMonthlyQuota = 15000000;
  const quotaImpactPercent = Math.min(100, Math.round((Number(wonAmount) / repMonthlyQuota) * 100));
  const stationImpact = ((Number(wonAmount) / 120000000) * 100).toFixed(2);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wonAmount || wonAmount <= 0) {
      setErrorMessage('Please enter a valid positive contract amount (UGX).');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await onConfirmWon({
        opportunityId: opportunity.id,
        wonAmountUGX: Number(wonAmount),
        broadcastStartDate: startDate,
        broadcastEndDate: endDate,
        slotsPerDay: Number(slotsPerDay),
        productService,
        notes: notes.trim()
      });
      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to attribute won deal');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 my-8">
        {/* Celebratory Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30">
              <Trophy className="w-6 h-6 animate-bounce" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-lg font-black text-slate-900">Record Closed Won Contract</h2>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full">
                  Revenue Attribution
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {opportunity.companyName} • {opportunity.district || 'Mbarara'} • {opportunity.assignedSalesperson}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Real-Time Attribution KPI Cards */}
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
            <p className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Final Value</p>
            <p className="text-sm font-black text-emerald-950 mt-0.5">{formatUGX(wonAmount)}</p>
            <p className="text-[10px] text-emerald-700">Gross Contract</p>
          </div>
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-center">
            <p className="text-[10px] font-bold text-blue-800 uppercase tracking-wider">Rep Quota Impact</p>
            <p className="text-sm font-black text-blue-950 mt-0.5">+{quotaImpactPercent}%</p>
            <p className="text-[10px] text-blue-700">of 15M UGX Goal</p>
          </div>
          <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-center">
            <p className="text-[10px] font-bold text-purple-800 uppercase tracking-wider">Station Share</p>
            <p className="text-sm font-black text-purple-950 mt-0.5">+{stationImpact}%</p>
            <p className="text-[10px] text-purple-700">Monthly Target</p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
          {errorMessage && (
            <div className="p-3 bg-rose-50 text-rose-800 border border-rose-200 rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Amount & Product Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Contract Signed Value (UGX) *</label>
              <input
                type="number"
                value={wonAmount}
                onChange={(e) => setWonAmount(Number(e.target.value))}
                step={100000}
                min={100000}
                className="w-full p-2.5 border border-slate-300 rounded-xl font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500 text-sm"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Broadcast Product Type</label>
              <select
                value={productService}
                onChange={(e) => setProductService(e.target.value as any)}
                className="w-full p-2.5 border border-slate-300 rounded-xl text-xs bg-white"
              >
                {STANDARD_PRODUCT_SERVICES.map(p => (
                  <option key={p.key} value={p.key}>{p.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Airtime Flight Dates & Frequency */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
            <p className="font-bold text-slate-800 flex items-center gap-1.5">
              <Radio className="w-4 h-4 text-emerald-600" />
              <span>Broadcast Airtime Flight Details</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-slate-600 font-medium mb-1">Flight Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 font-medium mb-1">Flight End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 font-medium mb-1">Slots / Day</label>
                <input
                  type="number"
                  value={slotsPerDay}
                  onChange={(e) => setSlotsPerDay(Number(e.target.value))}
                  min={1}
                  max={20}
                  className="w-full p-2 border border-slate-300 rounded-lg text-xs bg-white font-bold"
                />
              </div>
            </div>
          </div>

          {/* Attribution Notes */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">Commercial Closing Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-xl text-xs"
            />
          </div>

          {/* Attribution Tag Summary */}
          <div className="p-3 bg-slate-900 text-white rounded-xl text-[11px] space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-400">Credited Sales Rep:</span>
              <span className="font-bold text-emerald-400">{opportunity.assignedSalesperson || 'Willis Karugaba'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Territory Attribution:</span>
              <span className="font-bold">{opportunity.district || 'Western Uganda'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Lead Source Attribution:</span>
              <span className="font-bold">{lead?.source || 'FIELD_SCOUT'}</span>
            </div>
          </div>

          {/* Buttons */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-600 hover:text-slate-800 font-bold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl shadow-lg shadow-emerald-600/30 transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              <FileCheck className="w-4 h-4" />
              <span>{isSubmitting ? 'Attributing Revenue...' : 'Confirm & Attribute Revenue'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
