import React, { useState } from 'react';
import { 
  PhoneCall, 
  MessageSquare, 
  Users, 
  Mail, 
  Clock, 
  CheckCircle2, 
  Plus, 
  Calendar,
  AlertCircle
} from 'lucide-react';
import { Activity, FollowUp, Lead, ActivityType } from '../../types';

interface ActivitiesModuleProps {
  activities: Activity[];
  followUps: FollowUp[];
  leads: Lead[];
  onAddActivity: (act: Activity) => void;
  onAddFollowUp: (fol: FollowUp) => void;
  onCompleteFollowUp: (id: string) => void;
}

export const ActivitiesModule: React.FC<ActivitiesModuleProps> = ({
  activities,
  followUps,
  leads,
  onAddActivity,
  onAddFollowUp,
  onCompleteFollowUp
}) => {
  const [activeTab, setActiveTab] = useState<'FOLLOWUPS' | 'TIMELINE'>('FOLLOWUPS');

  // New Activity Modal/Form state
  const [isAddingActivity, setIsAddingActivity] = useState(false);
  const [actLeadId, setActLeadId] = useState(leads[0]?.id || '');
  const [actType, setActType] = useState<ActivityType>('PHONE_CALL');
  const [actSubject, setActSubject] = useState('');
  const [actDescription, setActDescription] = useState('');
  const [actOutcome, setActOutcome] = useState('CONNECTED');

  // New Follow-up state
  const [isAddingFollowUp, setIsAddingFollowUp] = useState(false);
  const [folLeadId, setFolLeadId] = useState(leads[0]?.id || '');
  const [folTitle, setFolTitle] = useState('');
  const [folDueDate, setFolDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [folPriority, setFolPriority] = useState<'URGENT' | 'HIGH' | 'NORMAL'>('HIGH');

  const handleSaveActivity = () => {
    if (!actSubject.trim()) return;
    const targetLead = leads.find(l => l.id === actLeadId);
    const newAct: Activity = {
      id: `act_${Date.now()}`,
      leadId: actLeadId,
      type: actType,
      subject: actSubject,
      description: actDescription,
      outcome: actOutcome,
      performedBy: targetLead?.assignedSalesperson || 'Willis K.',
      performedAt: new Date().toISOString()
    };
    onAddActivity(newAct);
    setIsAddingActivity(false);
    setActSubject('');
    setActDescription('');
  };

  const handleSaveFollowUp = () => {
    if (!folTitle.trim()) return;
    const targetLead = leads.find(l => l.id === folLeadId);
    const newFol: FollowUp = {
      id: `fol_${Date.now()}`,
      leadId: folLeadId,
      companyName: targetLead?.companyName || 'Corporate Client',
      title: folTitle,
      dueAt: `${folDueDate}T12:00:00Z`,
      priority: folPriority,
      status: 'PENDING',
      assignedTo: targetLead?.assignedSalesperson || 'Willis K.'
    };
    onAddFollowUp(newFol);
    setIsAddingFollowUp(false);
    setFolTitle('');
  };

  const getActivityIcon = (type: ActivityType) => {
    switch (type) {
      case 'PHONE_CALL': return <PhoneCall className="w-4 h-4 text-blue-600" />;
      case 'WHATSAPP_MESSAGE': return <MessageSquare className="w-4 h-4 text-emerald-600" />;
      case 'IN_PERSON_MEETING': return <Users className="w-4 h-4 text-purple-600" />;
      case 'EMAIL': return <Mail className="w-4 h-4 text-amber-600" />;
      default: return <Clock className="w-4 h-4 text-slate-500" />;
    }
  };

  return (
    <div id="activities-module-container" className="space-y-4">
      {/* Top Banner */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setActiveTab('FOLLOWUPS')}
              className={`px-4 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeTab === 'FOLLOWUPS' ? 'bg-white text-slate-900 font-bold shadow-xs' : 'text-slate-600'
              }`}
            >
              Follow-up Action Reminders ({followUps.filter(f => f.status === 'PENDING').length})
            </button>
            <button
              onClick={() => setActiveTab('TIMELINE')}
              className={`px-4 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeTab === 'TIMELINE' ? 'bg-white text-slate-900 font-bold shadow-xs' : 'text-slate-600'
              }`}
            >
              Sales Interaction Timeline ({activities.length})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsAddingFollowUp(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Schedule Follow-up</span>
          </button>
          <button
            onClick={() => setIsAddingActivity(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log Sales Activity</span>
          </button>
        </div>
      </div>

      {/* Follow-up View */}
      {activeTab === 'FOLLOWUPS' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <h4 className="font-bold text-slate-900 text-sm">Actionable Follow-up Pipeline</h4>

          <div className="space-y-3">
            {followUps.map((task) => (
              <div
                key={task.id}
                className={`p-4 rounded-xl border transition-all flex items-start justify-between gap-4 ${
                  task.status === 'COMPLETED'
                    ? 'bg-slate-50 border-slate-200 opacity-60'
                    : 'bg-white border-slate-200 hover:border-orange-300 shadow-2xs'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    onClick={() => onCompleteFollowUp(task.id)}
                    className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                      task.status === 'COMPLETED'
                        ? 'bg-green-600 border-green-600 text-white'
                        : 'border-slate-300 hover:border-green-600 text-transparent'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </button>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-xs">{task.companyName}</span>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase ${
                          task.priority === 'URGENT'
                            ? 'bg-red-100 text-red-700'
                            : task.priority === 'HIGH'
                            ? 'bg-orange-100 text-orange-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {task.priority}
                      </span>
                    </div>
                    <p className={`text-xs mt-1 ${task.status === 'COMPLETED' ? 'line-through text-slate-400' : 'text-slate-700 font-medium'}`}>
                      {task.title}
                    </p>
                    <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-2">
                      <span>Assigned: {task.assignedTo}</span>
                      <span>Due: {task.dueAt.slice(0, 10)}</span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">
                    {task.status}
                  </span>
                </div>
              </div>
            ))}

            {followUps.length === 0 && (
              <div className="text-center py-12 text-slate-400 text-xs">
                No active follow-ups scheduled.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Activity Timeline View */}
      {activeTab === 'TIMELINE' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4">
          <h4 className="font-bold text-slate-900 text-sm">Commercial Interaction Feed</h4>

          <div className="space-y-4 relative before:absolute before:left-5 before:top-4 before:bottom-4 before:w-0.5 before:bg-slate-100">
            {activities.map((act) => {
              const lead = leads.find(l => l.id === act.leadId);
              return (
                <div key={act.id} className="flex items-start gap-4 relative pl-2">
                  <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 z-10">
                    {getActivityIcon(act.type)}
                  </div>

                  <div className="flex-1 p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900">{lead?.companyName || 'Account'}</span>
                        <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded font-bold uppercase">
                          {act.type.replace('_', ' ')}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400">{act.performedAt.slice(0, 10)}</span>
                    </div>

                    <h5 className="font-bold text-xs text-slate-800">{act.subject}</h5>
                    <p className="text-xs text-slate-600 leading-relaxed">{act.description}</p>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 text-[10px] text-slate-500 font-medium">
                      <span>Logged by: {act.performedBy}</span>
                      {act.outcome && (
                        <span className="text-orange-600 font-bold">Outcome: {act.outcome}</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Schedule Follow-up Modal */}
      {isAddingFollowUp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full mx-4 shadow-2xl space-y-4 border border-slate-200">
            <h3 className="font-bold text-slate-900 text-base">Schedule Follow-up Action</h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Account:</label>
                <select
                  value={folLeadId}
                  onChange={(e) => setFolLeadId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-semibold"
                >
                  {leads.map(l => (
                    <option key={l.id} value={l.id}>{l.companyName} ({l.district})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Task Title / Action:</label>
                <input
                  type="text"
                  placeholder="e.g., Deliver revised rate card with 10% discount..."
                  value={folTitle}
                  onChange={(e) => setFolTitle(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Due Date:</label>
                  <input
                    type="date"
                    value={folDueDate}
                    onChange={(e) => setFolDueDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-medium"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Priority:</label>
                  <select
                    value={folPriority}
                    onChange={(e) => setFolPriority(e.target.value as any)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-bold"
                  >
                    <option value="URGENT">URGENT</option>
                    <option value="HIGH">HIGH</option>
                    <option value="NORMAL">NORMAL</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setIsAddingFollowUp(false)}
                className="px-3.5 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveFollowUp}
                className="px-4 py-2 bg-orange-600 text-white rounded-xl text-xs font-bold shadow-xs"
              >
                Save Task
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Log Activity Modal */}
      {isAddingActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full mx-4 shadow-2xl space-y-4 border border-slate-200">
            <h3 className="font-bold text-slate-900 text-base">Log Sales Activity</h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Account:</label>
                <select
                  value={actLeadId}
                  onChange={(e) => setActLeadId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-semibold"
                >
                  {leads.map(l => (
                    <option key={l.id} value={l.id}>{l.companyName} ({l.district})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Channel:</label>
                  <select
                    value={actType}
                    onChange={(e) => setActType(e.target.value as any)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-bold"
                  >
                    <option value="PHONE_CALL">Phone Call</option>
                    <option value="WHATSAPP_MESSAGE">WhatsApp Message</option>
                    <option value="IN_PERSON_MEETING">In-Person Meeting</option>
                    <option value="EMAIL">Email</option>
                    <option value="STATION_VISIT">Station Visit</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Outcome:</label>
                  <select
                    value={actOutcome}
                    onChange={(e) => setActOutcome(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-medium"
                  >
                    <option value="CONNECTED">Connected / Interested</option>
                    <option value="PROPOSAL_REQUESTED">Proposal Requested</option>
                    <option value="LEFT_VOICEMAIL">Left Message</option>
                    <option value="MEETING_BOOKED">Meeting Scheduled</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Subject:</label>
                <input
                  type="text"
                  placeholder="e.g., Discussed Q3 Agribusiness spot flight..."
                  value={actSubject}
                  onChange={(e) => setActSubject(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Notes & Discussion Summary:</label>
                <textarea
                  rows={3}
                  placeholder="Detailed notes from the conversation..."
                  value={actDescription}
                  onChange={(e) => setActDescription(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setIsAddingActivity(false)}
                className="px-3.5 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveActivity}
                className="px-4 py-2 bg-orange-600 text-white rounded-xl text-xs font-bold shadow-xs"
              >
                Log Interaction
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
