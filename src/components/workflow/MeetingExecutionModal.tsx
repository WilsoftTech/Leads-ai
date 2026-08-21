import React, { useState } from 'react';
import { 
  Users, 
  Calendar, 
  Clock, 
  MapPin, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  X, 
  FileText, 
  DollarSign, 
  Plus, 
  Trash2 
} from 'lucide-react';
import { Lead, ProductServiceType } from '../../types';
import { formatUGX, STANDARD_PRODUCT_SERVICES } from '../../utils/salesIntelligenceEngine';

interface MeetingExecutionModalProps {
  isOpen: boolean;
  lead: Lead | null;
  onClose: () => void;
  onCompleteMeeting: (payload: {
    leadId: string;
    meetingType: 'IN_PERSON' | 'VIRTUAL' | 'OUTSIDE_BROADCAST_SITE_VISIT';
    agendaDiscussed: string;
    notes: string;
    commitmentsMade?: string[];
    actionItems?: string[];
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

export const MeetingExecutionModal: React.FC<MeetingExecutionModalProps> = ({
  isOpen,
  lead,
  onClose,
  onCompleteMeeting
}) => {
  if (!isOpen || !lead) return null;

  const [meetingType, setMeetingType] = useState<'IN_PERSON' | 'VIRTUAL' | 'OUTSIDE_BROADCAST_SITE_VISIT'>('IN_PERSON');
  const [agenda, setAgenda] = useState(`Review ${lead.companyName} quarterly marketing priorities & present Boona FM 92.6 commercial packages`);
  const [notes, setNotes] = useState('');
  
  // Dynamic Commitments & Action Items
  const [commitmentInput, setCommitmentInput] = useState('');
  const [commitments, setCommitments] = useState<string[]>([
    'Client will review spot broadcast proposal by Friday',
    'Client requested sample Runyankore voice audio ad demo'
  ]);

  const [actionItemInput, setActionItemInput] = useState('');
  const [actionItems, setActionItems] = useState<string[]>([
    'Prepare official stamped Boona FM quotation',
    'Coordinate with production department for sample 30s ad script'
  ]);

  // Follow-up state
  const [scheduleFollowUp, setScheduleFollowUp] = useState(true);
  const inThreeDays = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [nextFollowUpDate, setNextFollowUpDate] = useState(inThreeDays);
  const [nextFollowUpTitle, setNextFollowUpTitle] = useState(`Send formal proposal after meeting: ${lead.companyName}`);

  // Opportunity conversion state
  const [convertToOpportunity, setConvertToOpportunity] = useState(true);
  const [oppProduct, setOppProduct] = useState<ProductServiceType>('SPOT_CAMPAIGN');
  const [oppAmount, setOppAmount] = useState<number>(lead.estimatedOpportunityUGX || 4500000);
  const nextMonth = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [oppExpectedClose, setOppExpectedClose] = useState(nextMonth);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleAddCommitment = () => {
    if (commitmentInput.trim()) {
      setCommitments([...commitments, commitmentInput.trim()]);
      setCommitmentInput('');
    }
  };

  const handleRemoveCommitment = (index: number) => {
    setCommitments(commitments.filter((_, i) => i !== index));
  };

  const handleAddActionItem = () => {
    if (actionItemInput.trim()) {
      setActionItems([...actionItems, actionItemInput.trim()]);
      setActionItemInput('');
    }
  };

  const handleRemoveActionItem = (index: number) => {
    setActionItems(actionItems.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notes.trim()) {
      setErrorMessage('Please enter meeting notes and key discussions.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await onCompleteMeeting({
        leadId: lead.id,
        meetingType,
        agendaDiscussed: agenda.trim(),
        notes: notes.trim(),
        commitmentsMade: commitments,
        actionItems: actionItems,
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
      setErrorMessage(err.message || 'Failed to record meeting');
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
            <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">Commercial Meeting & Presentation</h2>
              <p className="text-xs text-slate-500">
                {lead.companyName} • {lead.contactName || 'Managing Director'} • {lead.district}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
          {errorMessage && (
            <div className="p-3 bg-rose-50 text-rose-800 border border-rose-200 rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Meeting Type */}
          <div>
            <label className="block font-bold text-slate-700 mb-1.5">Meeting Format *</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: 'IN_PERSON', label: 'In-Person Pitch / Office Visit' },
                { key: 'OUTSIDE_BROADCAST_SITE_VISIT', label: 'OB Van / Site Inspection' },
                { key: 'VIRTUAL', label: 'Phone / Virtual Conference' }
              ].map(opt => (
                <button
                  type="button"
                  key={opt.key}
                  onClick={() => setMeetingType(opt.key as any)}
                  className={`p-2.5 rounded-xl border font-bold text-center transition-all ${
                    meetingType === opt.key ? 'bg-purple-50 text-purple-900 border-purple-300 ring-2 ring-purple-500 shadow-xs' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Agenda & Notes */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">Meeting Agenda Discussed</label>
            <input
              type="text"
              value={agenda}
              onChange={(e) => setAgenda(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-xl text-xs mb-2"
            />

            <label className="block font-bold text-slate-700 mb-1">Meeting Minutes & Discussion Notes *</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What package was pitched? What questions or rate preferences did the client raise?"
              className="w-full p-2.5 border border-slate-300 rounded-xl text-xs"
            />
          </div>

          {/* Client Commitments */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
            <label className="block font-bold text-slate-800">Client Commitments Made</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={commitmentInput}
                onChange={(e) => setCommitmentInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddCommitment())}
                placeholder="e.g. Will sign contract if 5 bonus spots are included"
                className="flex-1 p-2 border border-slate-300 rounded-lg text-xs bg-white"
              />
              <button
                type="button"
                onClick={handleAddCommitment}
                className="px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-lg transition-colors flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
            <div className="space-y-1 pt-1">
              {commitments.map((c, i) => (
                <div key={i} className="flex items-center justify-between p-2 bg-white rounded-lg border border-slate-200 text-[11px]">
                  <span>• {c}</span>
                  <button type="button" onClick={() => handleRemoveCommitment(i)} className="text-slate-400 hover:text-rose-600">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Follow-Up Engine */}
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

          {/* Convert to Opportunity */}
          <div className="p-3 bg-amber-50/50 border border-amber-200 rounded-xl space-y-2">
            <label className="flex items-center gap-2 font-bold text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={convertToOpportunity}
                onChange={(e) => setConvertToOpportunity(e.target.checked)}
                className="rounded text-amber-600"
              />
              <span>Convert to Active Opportunity (Advance Stage to Proposal)</span>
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
                  <label className="block text-[11px] text-slate-600 font-medium mb-1">Target Contract (UGX)</label>
                  <input
                    type="number"
                    value={oppAmount}
                    onChange={(e) => setOppAmount(Number(e.target.value))}
                    step={100000}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 font-medium mb-1">Target Close</label>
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
              className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl shadow-md transition-colors flex items-center gap-1.5 disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSubmitting ? 'Recording Meeting...' : 'Record Meeting & Advance'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
