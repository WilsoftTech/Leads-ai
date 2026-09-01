import React, { useState } from 'react';
import { 
  FileText, 
  Plus, 
  Trash2, 
  Printer, 
  Download, 
  CheckCircle, 
  Clock, 
  DollarSign,
  Radio,
  Send
} from 'lucide-react';
import { Proposal, ProposalLineItem, Lead } from '../../types';

interface ProposalModuleProps {
  proposals: Proposal[];
  leads: Lead[];
  onCreateProposal: (prop: Proposal) => void;
  onUpdateProposalStatus: (id: string, status: any) => void;
}

export const ProposalModule: React.FC<ProposalModuleProps> = ({
  proposals,
  leads,
  onCreateProposal,
  onUpdateProposalStatus
}) => {
  const [selectedProposal, setSelectedProposal] = useState<Proposal | null>(proposals[0] || null);
  const [isCreating, setIsCreating] = useState(false);

  // New Proposal Form State
  const [leadId, setLeadId] = useState(leads[0]?.id || '');
  const [campaignTitle, setCampaignTitle] = useState('Western Uganda Prime Radio Spot Flight');
  const [discountPercent, setDiscountPercent] = useState(10);
  const [paymentTerms, setPaymentTerms] = useState('50% Upon signing, 50% upon mid-campaign log verification');
  const [lineItems, setLineItems] = useState<ProposalLineItem[]>([
    {
      id: 'item_1',
      description: 'Morning Express Prime Spot (30s) - Peak Commute (06:30 - 08:30)',
      itemType: 'RECORDED_SPOT',
      quantity: 60,
      unitPriceUGX: 180000,
      totalPriceUGX: 10800000
    },
    {
      id: 'item_2',
      description: 'Evening Drive Live Presenter Mention (LPM 45s) by Station Host',
      itemType: 'LIVE_MENTION',
      quantity: 30,
      unitPriceUGX: 220000,
      totalPriceUGX: 6600000
    }
  ]);

  const grossAmount = lineItems.reduce((acc, item) => acc + item.totalPriceUGX, 0);
  const discountAmount = Math.round(grossAmount * (discountPercent / 100));
  const netAmount = grossAmount - discountAmount;
  const vatAmount = Math.round(netAmount * 0.18);
  const totalAmount = netAmount + vatAmount;

  const handleAddLineItem = () => {
    const newItem: ProposalLineItem = {
      id: `item_${Date.now()}`,
      description: 'Mid-Morning Community Voice 30s Spot',
      itemType: 'RECORDED_SPOT',
      quantity: 30,
      unitPriceUGX: 140000,
      totalPriceUGX: 4200000
    };
    setLineItems([...lineItems, newItem]);
  };

  const handleRemoveLineItem = (id: string) => {
    setLineItems(lineItems.filter(li => li.id !== id));
  };

  const handleUpdateLineItem = (id: string, field: 'description' | 'quantity' | 'unitPriceUGX', val: any) => {
    setLineItems(lineItems.map(item => {
      if (item.id === id) {
        const updated = { ...item, [field]: val };
        if (field === 'quantity' || field === 'unitPriceUGX') {
          updated.totalPriceUGX = Number(updated.quantity) * Number(updated.unitPriceUGX);
        }
        return updated;
      }
      return item;
    }));
  };

  const handleSaveProposal = () => {
    const targetLead = leads.find(l => l.id === leadId);
    const newProposal: Proposal = {
      id: `prop_${Date.now()}`,
      proposalNumber: `BN-2026-${String(proposals.length + 1).padStart(3, '0')}`,
      leadId,
      companyName: targetLead?.companyName || 'Corporate Client',
      targetContact: targetLead?.contacts[0]?.name || 'Commercial Director',
      campaignTitle,
      grossAmountUGX: grossAmount,
      discountPercent,
      netAmountUGX: netAmount,
      vatAmountUGX: vatAmount,
      totalAmountUGX: totalAmount,
      lineItems,
      paymentTerms,
      broadcastFlightDates: {
        start: new Date().toISOString().slice(0, 10),
        end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      },
      status: 'DRAFT',
      validUntil: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
      createdByUser: targetLead?.assignedSalesperson || 'Willis K.'
    };

    onCreateProposal(newProposal);
    setSelectedProposal(newProposal);
    setIsCreating(false);
  };

  const formatUGX = (val: number) => {
    if (!val) return 'UGX 0';
    return `UGX ${val.toLocaleString()}`;
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div id="proposal-module-container" className="space-y-4">
      {/* Top Banner */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-900 text-base">Boona FM 91.8 Rate & Quotation Studio</h3>
          <p className="text-xs text-slate-500">Official broadcast packages with 18% Uganda VAT & compliance terms</p>
        </div>

        <div className="flex items-center gap-2">
          {!isCreating ? (
            <button
              onClick={() => setIsCreating(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create New Proposal</span>
            </button>
          ) : (
            <button
              onClick={() => setIsCreating(false)}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold"
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {isCreating ? (
        /* Create Proposal Form */
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h4 className="font-bold text-slate-900 text-base">New Radio Commercial Quotation</h4>
            <p className="text-xs text-slate-500">Configure spots, LPMs and flight schedules</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Target Account:</label>
              <select
                value={leadId}
                onChange={(e) => setLeadId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold"
              >
                {leads.map(l => (
                  <option key={l.id} value={l.id}>
                    {l.companyName} ({l.district})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Campaign Title:</label>
              <input
                type="text"
                value={campaignTitle}
                onChange={(e) => setCampaignTitle(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Volume Discount (%):</label>
              <input
                type="number"
                min="0"
                max="50"
                value={discountPercent}
                onChange={(e) => setDiscountPercent(Number(e.target.value))}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold"
              />
            </div>
          </div>

          {/* Line Items Table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-slate-900 uppercase tracking-wider">Broadcast Schedule Line Items</span>
              <button
                onClick={handleAddLineItem}
                className="flex items-center gap-1 text-xs text-orange-600 font-bold hover:underline"
              >
                <Plus className="w-3 h-3" />
                <span>Add Spot Package</span>
              </button>
            </div>

            <div className="space-y-2">
              {lineItems.map((item) => (
                <div key={item.id} className="grid grid-cols-12 gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200 items-center text-xs">
                  <div className="col-span-6">
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => handleUpdateLineItem(item.id, 'description', e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                    />
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      placeholder="Qty"
                      value={item.quantity}
                      onChange={(e) => handleUpdateLineItem(item.id, 'quantity', Number(e.target.value))}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-center font-bold"
                    />
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      placeholder="Unit UGX"
                      value={item.unitPriceUGX}
                      onChange={(e) => handleUpdateLineItem(item.id, 'unitPriceUGX', Number(e.target.value))}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-bold"
                    />
                  </div>
                  <div className="col-span-1 text-right">
                    <button
                      onClick={() => handleRemoveLineItem(item.id)}
                      className="text-slate-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Pricing Totals Box */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 max-w-sm ml-auto space-y-2 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Gross Total:</span>
              <span className="font-semibold">{formatUGX(grossAmount)}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Discount ({discountPercent}%):</span>
              <span className="font-semibold">-{formatUGX(discountAmount)}</span>
            </div>
            <div className="flex justify-between text-slate-800 font-bold">
              <span>Net Advertising:</span>
              <span>{formatUGX(netAmount)}</span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>VAT (18% Uganda):</span>
              <span>{formatUGX(vatAmount)}</span>
            </div>
            <div className="flex justify-between text-base font-black text-slate-900 pt-2 border-t border-slate-200">
              <span>Total Payable:</span>
              <span className="text-orange-600">{formatUGX(totalAmount)}</span>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              onClick={() => setIsCreating(false)}
              className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveProposal}
              className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-xs"
            >
              Save & Generate Quotation
            </button>
          </div>
        </div>
      ) : (
        /* View Proposal List & Active Document */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          
          {/* Proposal Selector Sidebar */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Generated Proposals</span>
            {proposals.map((p) => (
              <div
                key={p.id}
                onClick={() => setSelectedProposal(p)}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  selectedProposal?.id === p.id
                    ? 'bg-white border-orange-300 shadow-xs'
                    : 'bg-white/70 border-slate-200 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-orange-600">{p.proposalNumber}</span>
                  <span className="text-[10px] bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded">
                    {p.status}
                  </span>
                </div>
                <h5 className="font-bold text-slate-900 text-xs mt-1 truncate">{p.companyName}</h5>
                <div className="flex items-center justify-between text-xs mt-2 pt-1 border-t border-slate-100">
                  <span className="text-slate-500 font-medium">{p.createdAt.slice(0, 10)}</span>
                  <span className="font-black text-slate-800">{formatUGX(p.totalAmountUGX)}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Active Proposal Printable Canvas */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-6">
            {selectedProposal ? (
              <div className="space-y-6">
                {/* Station Document Header */}
                <div className="flex items-start justify-between pb-6 border-b border-slate-200">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-orange-600 rounded-xl flex items-center justify-center text-white font-black text-2xl">
                      B
                    </div>
                    <div>
                      <h2 className="font-black text-xl text-slate-900 tracking-tight">BOONA FM 91.8</h2>
                      <p className="text-xs text-slate-500">The Voice of Western Uganda • Commercial Radio Services</p>
                      <p className="text-[10px] text-slate-400">Mbarara • Bushenyi • Rukungiri • Kabale • Kasese</p>
                    </div>
                  </div>

                  <div className="text-right text-xs">
                    <span className="font-black text-slate-900 text-sm block">{selectedProposal.proposalNumber}</span>
                    <span className="text-slate-500 block mt-0.5">Date: {selectedProposal.createdAt.slice(0, 10)}</span>
                    <span className="text-orange-600 font-semibold block">Valid Until: {selectedProposal.validUntil}</span>
                  </div>
                </div>

                {/* Client Reference */}
                <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[10px] block">Prepared For:</span>
                    <span className="font-bold text-slate-900 text-sm block mt-0.5">{selectedProposal.companyName}</span>
                    <span className="text-slate-600 block">Attn: {selectedProposal.targetContact || 'Marketing Team'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[10px] block">Campaign Schedule:</span>
                    <span className="font-bold text-slate-800 block mt-0.5">{selectedProposal.campaignTitle}</span>
                    <span className="text-slate-600 block">
                      Flight: {selectedProposal.broadcastFlightDates.start} to {selectedProposal.broadcastFlightDates.end}
                    </span>
                  </div>
                </div>

                {/* Line Items Detail */}
                <div className="space-y-2">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-600 uppercase tracking-wider text-[10px]">
                      <tr>
                        <th className="p-2.5 font-bold">Broadcast Item & Description</th>
                        <th className="p-2.5 font-bold text-center">Qty</th>
                        <th className="p-2.5 font-bold text-right">Unit Rate (UGX)</th>
                        <th className="p-2.5 font-bold text-right">Subtotal (UGX)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedProposal.lineItems.map((li) => (
                        <tr key={li.id}>
                          <td className="p-2.5 font-semibold text-slate-900">{li.description}</td>
                          <td className="p-2.5 text-center font-bold text-slate-700">{li.quantity}</td>
                          <td className="p-2.5 text-right text-slate-600">{formatUGX(li.unitPriceUGX)}</td>
                          <td className="p-2.5 text-right font-bold text-slate-900">{formatUGX(li.totalPriceUGX)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Summary Calculations */}
                <div className="flex justify-between items-start pt-4 border-t border-slate-200 text-xs">
                  <div className="space-y-1 text-slate-500 max-w-xs">
                    <p className="font-bold text-slate-700 text-xs">Compliance Terms:</p>
                    <p className="text-[11px] leading-relaxed">{selectedProposal.paymentTerms}</p>
                    <p className="text-[10px] text-slate-400">Includes weekly compliance broadcast certificates.</p>
                  </div>

                  <div className="w-64 space-y-1.5 text-right">
                    <div className="flex justify-between text-slate-600">
                      <span>Gross Value:</span>
                      <span className="font-semibold">{formatUGX(selectedProposal.grossAmountUGX)}</span>
                    </div>
                    {selectedProposal.discountPercent > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Discount ({selectedProposal.discountPercent}%):</span>
                        <span className="font-semibold">
                          -{formatUGX(Math.round(selectedProposal.grossAmountUGX * (selectedProposal.discountPercent / 100)))}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-700 font-bold">
                      <span>Net Broadcast Total:</span>
                      <span>{formatUGX(selectedProposal.netAmountUGX)}</span>
                    </div>
                    <div className="flex justify-between text-slate-500 text-[11px]">
                      <span>VAT (18%):</span>
                      <span>{formatUGX(selectedProposal.vatAmountUGX)}</span>
                    </div>
                    <div className="flex justify-between text-base font-black text-slate-900 pt-2 border-t border-slate-200">
                      <span>Total Amount:</span>
                      <span className="text-orange-600">{formatUGX(selectedProposal.totalAmountUGX)}</span>
                    </div>
                  </div>
                </div>

                {/* Print & Action Footer */}
                <div className="pt-6 border-t border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handlePrint}
                      className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Quotation</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onUpdateProposalStatus(selectedProposal.id, 'ACCEPTED')}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      Mark as Accepted
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-slate-400 text-xs">
                No proposal selected.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
