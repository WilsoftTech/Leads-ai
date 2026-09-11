import React, { useState } from 'react';
import {
  PerformanceCorrectiveAction,
  CorrectiveActionPlanStatus,
  UserRole,
} from '../../types';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  Plus,
  ArrowRight,
  TrendingUp,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';

interface CorrectiveActionsSectionProps {
  actions: PerformanceCorrectiveAction[];
  userRole?: UserRole;
  onCreateAction: (action: Partial<PerformanceCorrectiveAction>) => Promise<void>;
  onCompleteAction: (actionId: string, outcomeMetrics: Record<string, any>, notes?: string) => Promise<void>;
}

export const CorrectiveActionsSection: React.FC<CorrectiveActionsSectionProps> = ({
  actions,
  userRole = 'SALES_MANAGER',
  onCreateAction,
  onCompleteAction,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [completeModalAction, setCompleteModalAction] = useState<PerformanceCorrectiveAction | null>(null);
  const [outcomeRealizedRev, setOutcomeRealizedRev] = useState('6000000');
  const [outcomeNotes, setOutcomeNotes] = useState('Intervention executed successfully with confirmed spot bookings.');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [ownerName, setOwnerName] = useState('Willis Karugaba');
  const [priority, setPriority] = useState<'URGENT' | 'HIGH' | 'NORMAL'>('HIGH');
  const [expectedImpactUGX, setExpectedImpactUGX] = useState('5000000');
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 86400000 * 10).toISOString().split('T')[0]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreateAction({
      title,
      description,
      ownerId: ownerName === 'Willis Karugaba' ? 'usr_rep_1' : 'usr_rep_2',
      ownerName,
      priority,
      expectedImpactUGX: Number(expectedImpactUGX),
      dueDate: new Date(dueDate).toISOString(),
    });
    setIsModalOpen(false);
    setTitle('');
    setDescription('');
  };

  const handleCompleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeModalAction) return;
    await onCompleteAction(
      completeModalAction.id,
      { realizedUGX: Number(outcomeRealizedRev), stalledOppsCount: 0 },
      outcomeNotes
    );
    setCompleteModalAction(null);
  };

  return (
    <div id="corrective-actions-section" className="space-y-6">
      {/* Header with Add Action */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded bg-blue-100 text-blue-800 text-xs font-bold">
              Closed-Loop Operational Actions
            </span>
            <span className="text-xs text-slate-500 font-medium">
              {actions.length} Tracked Actions
            </span>
          </div>
          <h3 className="text-xl font-bold text-slate-900 mt-1">
            Performance Corrective Action Plans & Effectiveness Measurement
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Structured corrective actions with baseline vs outcome empirical delta measurement
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>New Corrective Action</span>
        </button>
      </div>

      {/* Action Plans Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Action & Description</th>
                <th className="py-3 px-4">Owner</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Expected Impact</th>
                <th className="py-3 px-4">Status & Effectiveness</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {actions.map((act) => (
                <tr key={act.id} className="hover:bg-slate-50/70 transition-all">
                  <td className="py-3.5 px-4 max-w-sm">
                    <div className="space-y-0.5">
                      <span className="font-bold text-slate-900 block">{act.title}</span>
                      <span className="text-slate-500 line-clamp-1">{act.description}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className="font-semibold text-slate-900">{act.ownerName}</span>
                    <span className="text-[11px] text-slate-400 block">Due: {act.dueDate.split('T')[0]}</span>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      act.priority === 'URGENT' ? 'bg-red-100 text-red-700' : act.priority === 'HIGH' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {act.priority}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap font-black text-slate-900">
                    UGX {(act.expectedImpactUGX / 1_000_000).toFixed(1)}M
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="space-y-0.5">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                        act.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                      }`}>
                        {act.status}
                      </span>
                      {act.status === 'COMPLETED' && (
                        <span className="text-[11px] font-bold text-emerald-700 block">
                          Result: {act.effectivenessResult}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    {act.status !== 'COMPLETED' ? (
                      <button
                        onClick={() => setCompleteModalAction(act)}
                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold transition-all"
                      >
                        Complete
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">Completed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: New Action */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl space-y-4 border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">Create Corrective Action Plan</h3>
            <form onSubmit={handleCreate} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Action Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. In-Person Strategy Session with Tea Corp Director"
                  className="w-full border border-slate-300 rounded-lg p-2.5 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description & Operational Details</label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Details of the intervention..."
                  className="w-full border border-slate-300 rounded-lg p-2.5 text-xs text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Assignee</label>
                  <select
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg p-2 text-xs text-slate-900"
                  >
                    <option value="Willis Karugaba">Willis Karugaba</option>
                    <option value="Patience Akello">Patience Akello</option>
                    <option value="Dickson Nuwabiine">Dickson Nuwabiine</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as any)}
                    className="w-full border border-slate-300 rounded-lg p-2 text-xs text-slate-900"
                  >
                    <option value="NORMAL">NORMAL</option>
                    <option value="HIGH">HIGH</option>
                    <option value="URGENT">URGENT</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Expected Impact (UGX)</label>
                  <input
                    type="number"
                    value={expectedImpactUGX}
                    onChange={(e) => setExpectedImpactUGX(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg p-2 text-xs text-slate-900"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg p-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-600 font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700"
                >
                  Create Action
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Complete Action */}
      {completeModalAction && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl space-y-4 border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">Complete & Measure Action Plan</h3>
            <p className="text-xs text-slate-500">
              Record post-intervention outcome metrics for empirical effectiveness evaluation.
            </p>

            <form onSubmit={handleCompleteSubmit} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Observed Revenue Realized (UGX)</label>
                <input
                  type="number"
                  value={outcomeRealizedRev}
                  onChange={(e) => setOutcomeRealizedRev(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Completion Notes</label>
                <textarea
                  rows={3}
                  value={outcomeNotes}
                  onChange={(e) => setOutcomeNotes(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2 text-xs text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCompleteModalAction(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-slate-600 font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-bold hover:bg-emerald-700"
                >
                  Submit Completion
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
