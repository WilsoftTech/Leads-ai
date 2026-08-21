import React, { useState } from 'react';
import { 
  MessageSquare, 
  Send, 
  Copy, 
  ExternalLink, 
  Check, 
  X, 
  Sparkles, 
  Clock, 
  Calendar, 
  CheckCircle2, 
  AlertCircle,
  Share2
} from 'lucide-react';
import { Lead, ProductServiceType } from '../../types';
import { formatUGX, STANDARD_PRODUCT_SERVICES } from '../../utils/salesIntelligenceEngine';
import { normalizePhoneNumber } from '../../data/mockData';

interface WhatsAppExecutionModalProps {
  isOpen: boolean;
  lead: Lead | null;
  onClose: () => void;
  onCompleteWhatsApp: (payload: {
    leadId: string;
    pitchMessage: string;
    outcome?: 'SENT' | 'REPLIED_INTERESTED' | 'REPLIED_OBJECTION' | 'NO_REPLY';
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

export const WhatsAppExecutionModal: React.FC<WhatsAppExecutionModalProps> = ({
  isOpen,
  lead,
  onClose,
  onCompleteWhatsApp
}) => {
  if (!isOpen || !lead) return null;

  // Build default Ugandan broadcast sales pitch
  const defaultPitch = lead.generatedPitch?.outreachDraft || 
`Agandi ${lead.contactName || 'Managing Director'},

I hope your week at *${lead.companyName}* is going well.

This is Willis Karugaba from *Boona FM 92.6* in Rukungiri. With the current ${lead.advertisingTrigger || 'business season in Western Uganda'}, we are running exclusive prime commercial packages across Mbarara, Kabale, Rukungiri, and Greater Kigezi.

We reach over 1.8 million active Runyankore/Rukiga listeners daily during our top-rated *Morning Express* and *Evening Drive* shows.

Would you be open to a quick 5-minute chat or brief WhatsApp review of our spot rates & bonus live presenter mentions for ${lead.companyName}?

Kind regards,
*Willis Karugaba*
Commercial Sales Executive
Boona FM 92.6 • Rukungiri`;

  const [pitchMessage, setPitchMessage] = useState(defaultPitch);
  const [copied, setCopied] = useState(false);
  const [outcome, setOutcome] = useState<'SENT' | 'REPLIED_INTERESTED' | 'REPLIED_OBJECTION' | 'NO_REPLY'>('SENT');

  // Follow-up state
  const [scheduleFollowUp, setScheduleFollowUp] = useState(true);
  const inTwoDays = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [nextFollowUpDate, setNextFollowUpDate] = useState(inTwoDays);
  const [nextFollowUpTitle, setNextFollowUpTitle] = useState(`Follow up on WhatsApp pitch: ${lead.companyName}`);

  // Opportunity conversion state
  const [convertToOpportunity, setConvertToOpportunity] = useState(false);
  const [oppProduct, setOppProduct] = useState<ProductServiceType>('SPOT_CAMPAIGN');
  const [oppAmount, setOppAmount] = useState<number>(lead.estimatedOpportunityUGX || 3500000);
  const nextMonth = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [oppExpectedClose, setOppExpectedClose] = useState(nextMonth);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // WhatsApp Link Builder
  const cleanPhone = lead.phone ? lead.phone.replace(/[^0-9]/g, '') : '';
  const waPhone = cleanPhone.startsWith('0') ? `256${cleanPhone.slice(1)}` : cleanPhone;
  const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(pitchMessage)}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(pitchMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenWhatsApp = () => {
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pitchMessage.trim()) {
      setErrorMessage('Pitch message cannot be empty.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await onCompleteWhatsApp({
        leadId: lead.id,
        pitchMessage: pitchMessage.trim(),
        outcome,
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
      setErrorMessage(err.message || 'Failed to record WhatsApp activity');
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
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">WhatsApp Commercial Outreach</h2>
              <p className="text-xs text-slate-500">
                {lead.companyName} • {lead.contactName || 'Decision Maker'} • {lead.phone}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Launch & Copy Controls */}
        <div className="mt-4 p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-emerald-950">
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              Direct recipient: <strong>{lead.phone || 'No phone set'}</strong> ({lead.district})
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-emerald-600" />}
              <span>{copied ? 'Copied!' : 'Copy Text'}</span>
            </button>

            {lead.phone && (
              <button
                type="button"
                onClick={handleOpenWhatsApp}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in WhatsApp</span>
              </button>
            )}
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

          {/* Pitch Textarea */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-bold text-slate-700">WhatsApp Message Content (Editable)</label>
              <button
                type="button"
                onClick={() => setPitchMessage(defaultPitch)}
                className="text-[11px] text-emerald-700 hover:underline font-semibold"
              >
                Reset to AI Draft
              </button>
            </div>
            <textarea
              rows={7}
              value={pitchMessage}
              onChange={(e) => setPitchMessage(e.target.value)}
              className="w-full p-3 border border-slate-300 rounded-xl font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-slate-50/50"
            />
          </div>

          {/* Outreach Status Selector */}
          <div>
            <label className="block font-bold text-slate-700 mb-1.5">Action Status *</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { key: 'SENT', label: 'Message Sent', color: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
                { key: 'REPLIED_INTERESTED', label: 'Replied: Interested', color: 'bg-blue-50 text-blue-800 border-blue-300' },
                { key: 'REPLIED_OBJECTION', label: 'Replied: Objection', color: 'bg-amber-50 text-amber-800 border-amber-300' },
                { key: 'NO_REPLY', label: 'Awaiting Reply', color: 'bg-slate-50 text-slate-700 border-slate-300' }
              ].map(opt => (
                <button
                  type="button"
                  key={opt.key}
                  onClick={() => setOutcome(opt.key as any)}
                  className={`p-2 rounded-xl border font-bold text-center transition-all ${
                    outcome === opt.key ? `${opt.color} ring-2 ring-emerald-500 shadow-xs` : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Follow-Up Engine Trigger */}
          <div className="p-3 bg-indigo-50/50 border border-indigo-200 rounded-xl space-y-2">
            <label className="flex items-center gap-2 font-bold text-indigo-950 cursor-pointer">
              <input
                type="checkbox"
                checked={scheduleFollowUp}
                onChange={(e) => setScheduleFollowUp(e.target.checked)}
                className="rounded text-indigo-600"
              />
              <span>Schedule Next Smart Follow-Up</span>
            </label>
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

          {/* 1-Click Opportunity Conversion */}
          <div className="p-3 bg-amber-50/50 border border-amber-200 rounded-xl space-y-2">
            <label className="flex items-center gap-2 font-bold text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={convertToOpportunity}
                onChange={(e) => setConvertToOpportunity(e.target.checked)}
                className="rounded text-amber-600"
              />
              <span>Convert to Commercial Opportunity</span>
            </label>
            {convertToOpportunity && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <div>
                  <label className="block text-[11px] text-slate-600 font-medium mb-1">Product</label>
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
                  <label className="block text-[11px] text-slate-600 font-medium mb-1">Estimated UGX</label>
                  <input
                    type="number"
                    value={oppAmount}
                    onChange={(e) => setOppAmount(Number(e.target.value))}
                    step={100000}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 font-medium mb-1">Expected Close</label>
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
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition-colors flex items-center gap-1.5 disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSubmitting ? 'Logging Action...' : 'Log WhatsApp & Follow-Up'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
