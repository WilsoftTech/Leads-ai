import React, { useState } from 'react';
import { 
  Phone, 
  PhoneCall, 
  Clock, 
  Calendar, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  Building2, 
  User, 
  DollarSign, 
  X, 
  HelpCircle, 
  ChevronRight,
  Radio,
  FileText
} from 'lucide-react';
import { Lead, ProductServiceType } from '../../types';
import { formatUGX, STANDARD_PRODUCT_SERVICES } from '../../utils/salesIntelligenceEngine';

interface CallExecutionModalProps {
  isOpen: boolean;
  lead: Lead | null;
  onClose: () => void;
  onCompleteCall: (payload: {
    leadId: string;
    outcome: 'CONNECTED_INTERESTED' | 'CONNECTED_OBJECTION' | 'SCHEDULED_MEETING' | 'LEFT_VOICEMAIL' | 'NO_ANSWER' | 'WRONG_NUMBER';
    notes: string;
    callDurationSec?: number;
    scheduleFollowUp: boolean;
    nextFollowUpDate?: string;
    nextFollowUpTitle?: string;
    convertToOpportunity: boolean;
    opportunityData?: {
      title?: string;
      productService?: ProductServiceType;
      amountUGX?: number;
      expectedCloseDate?: string;
    };
  }) => Promise<void>;
}

export const CallExecutionModal: React.FC<CallExecutionModalProps> = ({
  isOpen,
  lead,
  onClose,
  onCompleteCall
}) => {
  if (!isOpen || !lead) return null;

  // Call outcome state
  const [outcome, setOutcome] = useState<'CONNECTED_INTERESTED' | 'CONNECTED_OBJECTION' | 'SCHEDULED_MEETING' | 'LEFT_VOICEMAIL' | 'NO_ANSWER' | 'WRONG_NUMBER'>('CONNECTED_INTERESTED');
  const [notes, setNotes] = useState('');
  const [durationSec, setDurationSec] = useState<number>(120);
  
  // Follow-up state
  const [scheduleFollowUp, setScheduleFollowUp] = useState(true);
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [nextFollowUpDate, setNextFollowUpDate] = useState(tomorrow);
  const [nextFollowUpTitle, setNextFollowUpTitle] = useState(`Follow up on call with ${lead.contactName || lead.companyName}`);

  // Opportunity conversion state
  const [convertToOpportunity, setConvertToOpportunity] = useState(false);
  const [oppProduct, setOppProduct] = useState<ProductServiceType>('SPOT_CAMPAIGN');
  const [oppAmount, setOppAmount] = useState<number>(lead.estimatedOpportunityUGX || 3500000);
  const nextMonth = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [oppExpectedClose, setOppExpectedClose] = useState(nextMonth);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Suggested talking points from lead
  const hook = lead.generatedPitch?.openingHook || `Hello ${lead.contactName || 'Sir/Madam'}, I'm calling from Boona FM 92.6 in Rukungiri regarding your advertising plans for ${lead.advertisingTrigger || lead.industry}.`;
  const keyPoints = lead.generatedPitch?.keyTalkingPoints || [
    `Boona FM reaches over 1.8M active Runyankore/Rukiga listeners daily across Western Uganda.`,
    `We have prime commercial slots available during Morning Express and Evening Drive.`,
    `We can offer an exclusive bundled package with live presenter mentions for ${lead.companyName}.`
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notes.trim()) {
      setErrorMessage('Please enter call notes or outcome summary.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await onCompleteCall({
        leadId: lead.id,
        outcome,
        notes: notes.trim(),
        callDurationSec: Number(durationSec),
        scheduleFollowUp,
        nextFollowUpDate: scheduleFollowUp ? nextFollowUpDate : undefined,
        nextFollowUpTitle: scheduleFollowUp ? nextFollowUpTitle : undefined,
        convertToOpportunity,
        opportunityData: convertToOpportunity ? {
          title: `${lead.companyName} - ${oppProduct}`,
          productService: oppProduct,
          amountUGX: Number(oppAmount),
          expectedCloseDate: oppExpectedClose
        } : undefined
      });
      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to record call');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 my-8">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">Phone Outreach Execution</h2>
              <p className="text-xs text-slate-500">
                {lead.companyName} • {lead.district} • {lead.phone || 'No phone set'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Call Quick Dial Banner */}
        <div className="mt-4 p-3 bg-blue-50/70 border border-blue-200 rounded-xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-blue-900">
            <Radio className="w-4 h-4 text-blue-600 shrink-0 animate-pulse" />
            <span>
              <strong>Target Decision Maker:</strong> {lead.contactName || 'Managing Director'} ({lead.contactTitle || 'Owner'})
            </span>
          </div>
          {lead.phone && (
            <a
              href={`tel:${lead.phone}`}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow-xs shrink-0"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Dial {lead.phone}</span>
            </a>
          )}
        </div>

        {/* AI Call Prep Sheet */}
        <div className="mt-4 p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-2">
          <div className="flex items-center gap-1.5 font-bold text-slate-900">
            <Sparkles className="w-4 h-4 text-orange-600" />
            <span>AI Call Prep & 15-Second Opening Hook</span>
          </div>
          <p className="text-slate-700 italic bg-white p-2.5 rounded-lg border border-slate-200">
            "{hook}"
          </p>
          <div className="space-y-1">
            <p className="font-bold text-slate-700 text-[11px] uppercase tracking-wider">Key Talking Points:</p>
            <ul className="list-disc list-inside space-y-0.5 text-slate-600 text-[11px]">
              {keyPoints.map((pt, i) => (
                <li key={i}>{pt}</li>
              ))}
            </ul>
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

          {/* Outcome Selector */}
          <div>
            <label className="block font-bold text-slate-700 mb-1.5">Call Outcome *</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { key: 'CONNECTED_INTERESTED', label: 'Interested in Airtime', color: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
                { key: 'SCHEDULED_MEETING', label: 'Meeting Scheduled', color: 'bg-purple-50 text-purple-800 border-purple-300' },
                { key: 'CONNECTED_OBJECTION', label: 'Objection Raised', color: 'bg-amber-50 text-amber-800 border-amber-300' },
                { key: 'LEFT_VOICEMAIL', label: 'Voicemail / Secretary', color: 'bg-blue-50 text-blue-800 border-blue-300' },
                { key: 'NO_ANSWER', label: 'Busy / No Answer', color: 'bg-slate-50 text-slate-700 border-slate-300' },
                { key: 'WRONG_NUMBER', label: 'Wrong Number', color: 'bg-rose-50 text-rose-800 border-rose-300' }
              ].map(opt => (
                <button
                  type="button"
                  key={opt.key}
                  onClick={() => setOutcome(opt.key as any)}
                  className={`p-2.5 rounded-xl border font-bold text-left transition-all ${
                    outcome === opt.key ? `${opt.color} ring-2 ring-blue-500 shadow-xs` : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Notes & Duration */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Call Discussion Notes *</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Key points discussed, client budget hints, programs they listen to, objections..."
                className="w-full p-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-xs"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Duration (Seconds)</label>
              <input
                type="number"
                value={durationSec}
                onChange={(e) => setDurationSec(Number(e.target.value))}
                min={0}
                step={10}
                className="w-full p-2.5 border border-slate-300 rounded-xl text-xs"
              />
            </div>
          </div>

          {/* Follow-Up Engine Trigger */}
          <div className="p-3 bg-indigo-50/50 border border-indigo-200 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 font-bold text-indigo-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={scheduleFollowUp}
                  onChange={(e) => setScheduleFollowUp(e.target.checked)}
                  className="rounded text-indigo-600"
                />
                <span>Schedule Next Smart Follow-Up</span>
              </label>
            </div>
            {scheduleFollowUp && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="block text-[11px] text-slate-600 font-medium mb-1">Due Date</label>
                  <input
                    type="date"
                    value={nextFollowUpDate}
                    onChange={(e) => setNextFollowUpDate(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 font-medium mb-1">Task Title</label>
                  <input
                    type="text"
                    value={nextFollowUpTitle}
                    onChange={(e) => setNextFollowUpTitle(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 1-Click Convert to Commercial Opportunity */}
          <div className="p-3 bg-amber-50/50 border border-amber-200 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 font-bold text-amber-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={convertToOpportunity}
                  onChange={(e) => setConvertToOpportunity(e.target.checked)}
                  className="rounded text-amber-600"
                />
                <span>Convert to Commercial Opportunity (Open Pipeline Deal)</span>
              </label>
            </div>
            {convertToOpportunity && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <div>
                  <label className="block text-[11px] text-slate-600 font-medium mb-1">Advertising Product</label>
                  <select
                    value={oppProduct}
                    onChange={(e) => setOppProduct(e.target.value as any)}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    {STANDARD_PRODUCT_SERVICES.map(p => (
                      <option key={p.key} value={p.key}>{p.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 font-medium mb-1">Estimated Value (UGX)</label>
                  <input
                    type="number"
                    value={oppAmount}
                    onChange={(e) => setOppAmount(Number(e.target.value))}
                    step={100000}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 font-medium mb-1">Target Close Date</label>
                  <input
                    type="date"
                    value={oppExpectedClose}
                    onChange={(e) => setOppExpectedClose(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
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
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md transition-colors flex items-center gap-1.5 disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSubmitting ? 'Logging Action...' : 'Complete & Log Call'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
