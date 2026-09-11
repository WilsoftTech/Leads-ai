import React, { useState } from 'react';
import {
  ManagementIntervention,
  UserRole,
} from '../../types';
import {
  ShieldAlert,
  UserCheck,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Lock,
  ArrowRight,
} from 'lucide-react';

interface InterventionsSectionProps {
  interventions: ManagementIntervention[];
  userRole?: UserRole;
  onCreateIntervention: (payload: Partial<ManagementIntervention>) => Promise<void>;
  onCloseIntervention: (id: string, resultClassification: any, notes: string) => Promise<void>;
}

export const InterventionsSection: React.FC<InterventionsSectionProps> = ({
  interventions,
  userRole = 'SALES_MANAGER',
  onCreateIntervention,
  onCloseIntervention,
}) => {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedIntervention, setSelectedIntervention] = useState<ManagementIntervention | null>(null);
  const [closeNotes, setCloseNotes] = useState('Confirmed positive revenue turnaround with client agreement signed.');
  const [closeClassification, setCloseClassification] = useState('EFFECTIVE');

  const [title, setTitle] = useState('');
  const [reason, setReason] = useState('');
  const [justification, setJustification] = useState('');
  const [targetEntityName, setTargetEntityName] = useState('Kabale District');
  const [targetEntityType, setTargetEntityType] = useState<'TERRITORY' | 'PRODUCT' | 'ACCOUNT' | 'SALESPERSON'>('TERRITORY');
  const [financialExposureUGX, setFinancialExposureUGX] = useState('8500000');
  const [expectedOutcome, setExpectedOutcome] = useState('Close 2 hospital sponsorships in Kabale within 14 days.');
  const [deadline, setDeadline] = useState(new Date(Date.now() + 86400000 * 14).toISOString().split('T')[0]);

  const isManagerOrAdmin = userRole === 'ADMIN' || userRole === 'SALES_MANAGER';

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreateIntervention({
      title,
      reason,
      justification,
      targetEntityId: `target_${Date.now()}`,
      targetEntityType,
      targetEntityName,
      financialExposureUGX: Number(financialExposureUGX),
      expectedOutcome,
      deadline: new Date(deadline).toISOString(),
    });
    setIsCreateOpen(false);
    setTitle('');
    setJustification('');
  };

  const handleCloseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIntervention) return;
    await onCloseIntervention(selectedIntervention.id, closeClassification, closeNotes);
    setSelectedIntervention(null);
  };

  return (
    <div id="interventions-section" className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded bg-purple-100 text-purple-800 text-xs font-bold">
              Executive Management Governance
            </span>
            <span className="text-xs text-slate-500 font-medium">
              {interventions.length} Documented Interventions
            </span>
          </div>
          <h3 className="text-xl font-bold text-slate-900 mt-1">
            Management Intervention Tracking & Audit Log
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Documented manager-led co-rides, discounted bundle authorizations, and emergency escalations
          </p>
        </div>

        {isManagerOrAdmin && (
          <button
            onClick={() => setIsCreateOpen(true)}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold transition-all shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Create Intervention</span>
          </button>
        )}
      </div>

      {/* Interventions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {interventions.map((item) => (
          <div
            key={item.id}
            className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-3 flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  item.status === 'ACTIVE' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {item.status}
                </span>
                <span className="text-xs font-bold text-slate-900">
                  Exposure: UGX {(item.financialExposureUGX / 1_000_000).toFixed(1)}M
                </span>
              </div>

              <h4 className="text-sm font-bold text-slate-900">{item.title}</h4>
              <p className="text-xs text-slate-600">
                <span className="font-semibold text-slate-700">Target:</span> {item.targetEntityName} ({item.targetEntityType}) • Manager: {item.managerName}
              </p>

              <div className="bg-slate-50 rounded-lg p-3 space-y-1 text-xs">
                <span className="font-bold text-slate-700 block">Documented Justification:</span>
                <p className="text-slate-600">{item.justification}</p>
                <span className="font-bold text-slate-700 block pt-1">Expected Outcome:</span>
                <p className="text-slate-600">{item.expectedOutcome}</p>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-400">Deadline: {item.deadline.split('T')[0]}</span>
              {item.status === 'ACTIVE' && isManagerOrAdmin ? (
                <button
                  onClick={() => setSelectedIntervention(item)}
                  className="px-3 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded font-bold text-xs"
                >
                  Close & Document
                </button>
              ) : (
                <span className="font-bold text-emerald-700">Result: {item.resultClassification}</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Modal: Create Intervention */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl space-y-4 border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">Initiate Management Intervention</h3>
            <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Intervention Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Kabale Territory Hospital Outreach Acceleration"
                  className="w-full border border-slate-300 rounded-lg p-2.5 text-xs text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Target Entity Name</label>
                  <input
                    type="text"
                    required
                    value={targetEntityName}
                    onChange={(e) => setTargetEntityName(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg p-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Target Type</label>
                  <select
                    value={targetEntityType}
                    onChange={(e) => setTargetEntityType(e.target.value as any)}
                    className="w-full border border-slate-300 rounded-lg p-2 text-xs text-slate-900"
                  >
                    <option value="TERRITORY">TERRITORY</option>
                    <option value="ACCOUNT">ACCOUNT</option>
                    <option value="PRODUCT">PRODUCT</option>
                    <option value="SALESPERSON">SALESPERSON</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Documented Justification (Min 10 chars)</label>
                <textarea
                  required
                  rows={2}
                  value={justification}
                  onChange={(e) => setJustification(e.target.value)}
                  placeholder="Explain why this management intervention is required..."
                  className="w-full border border-slate-300 rounded-lg p-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Expected Commercial Outcome</label>
                <input
                  type="text"
                  required
                  value={expectedOutcome}
                  onChange={(e) => setExpectedOutcome(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2 text-xs text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Financial Exposure (UGX)</label>
                  <input
                    type="number"
                    value={financialExposureUGX}
                    onChange={(e) => setFinancialExposureUGX(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg p-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Deadline</label>
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg p-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-600 font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg font-bold hover:bg-purple-700"
                >
                  Save Intervention
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Close Intervention */}
      {selectedIntervention && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl space-y-4 border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">Close Management Intervention</h3>
            <form onSubmit={handleCloseSubmit} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Result Classification</label>
                <select
                  value={closeClassification}
                  onChange={(e) => setCloseClassification(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2 text-xs text-slate-900"
                >
                  <option value="EFFECTIVE">EFFECTIVE</option>
                  <option value="PARTIALLY_EFFECTIVE">PARTIALLY EFFECTIVE</option>
                  <option value="INEFFECTIVE">INEFFECTIVE</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Resolution & Outcome Notes</label>
                <textarea
                  rows={3}
                  value={closeNotes}
                  onChange={(e) => setCloseNotes(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2 text-xs text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedIntervention(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-600 font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg font-bold hover:bg-purple-700"
                >
                  Confirm Close
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
