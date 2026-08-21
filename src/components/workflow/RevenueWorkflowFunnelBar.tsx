import { 
  Phone, 
  MessageSquare, 
  Users, 
  Calendar, 
  Clock, 
  Sparkles, 
  TrendingUp, 
  Trophy, 
  CheckCircle2, 
  Flame,
  ArrowRight,
  Filter
} from 'lucide-react';
import { Lead, Opportunity, Activity, FollowUp } from '../../types';
import { formatUGX } from '../../utils/salesIntelligenceEngine';

interface RevenueWorkflowFunnelBarProps {
  leads: Lead[];
  opportunities?: Opportunity[];
  activities?: Activity[];
  followUps?: FollowUp[];
  activeStep?: string;
  onSelectStep?: (stepId: string) => void;
  onOpenQuickAction?: (actionType: 'CALL' | 'WHATSAPP' | 'MEETING') => void;
}

export const RevenueWorkflowFunnelBar: React.FC<RevenueWorkflowFunnelBarProps> = ({
  leads,
  opportunities = [],
  activities = [],
  followUps = [],
  activeStep,
  onSelectStep,
  onOpenQuickAction
}) => {
  // Compute real-time funnel metrics
  const totalLeads = leads.filter(l => !l.isArchived).length;
  const highPriorityLeads = leads.filter(l => !l.isArchived && l.salesPriority === 'HIGH').length;
  const hotLeads = leads.filter(l => !l.isArchived && l.temperature === 'HOT').length;
  const leadsWithSignals = leads.filter(l => !l.isArchived && (l.advertisingTrigger || l.research)).length;
  const todayDueCount = followUps.filter(f => f.status === 'PENDING').length;
  
  const totalActivitiesCount = activities.length;
  const openOppsCount = opportunities.filter(o => o.stage !== 'WON' && o.stage !== 'LOST').length;
  const wonOpps = opportunities.filter(o => o.stage === 'WON');
  const wonRevenueUGX = wonOpps.reduce((sum, o) => sum + Number(o.amountUGX || 0), 0);

  const steps = [
    {
      id: 'crm-leads',
      label: 'All Leads',
      metric: `${totalLeads}`,
      subLabel: 'Total Prospect Pool',
      color: 'border-slate-300 text-slate-700 bg-slate-50',
      activeColor: 'border-blue-600 bg-blue-50 text-blue-900',
    },
    {
      id: 'priority',
      label: 'Deterministic Priority',
      metric: `${highPriorityLeads} High`,
      subLabel: '7-Dim Scored',
      color: 'border-amber-300 text-amber-800 bg-amber-50/50',
      activeColor: 'border-amber-600 bg-amber-50 text-amber-950',
    },
    {
      id: 'signals',
      label: 'AI Business Signals',
      metric: `${leadsWithSignals}`,
      subLabel: 'Harvest / Intakes',
      color: 'border-purple-300 text-purple-800 bg-purple-50/50',
      activeColor: 'border-purple-600 bg-purple-50 text-purple-950',
    },
    {
      id: 'queue',
      label: "Today's Queue",
      metric: `${hotLeads} Hot`,
      subLabel: 'Prioritized Actions',
      color: 'border-orange-300 text-orange-800 bg-orange-50/50',
      activeColor: 'border-orange-600 bg-orange-50 text-orange-950',
    },
    {
      id: 'outreach',
      label: 'Call / WA / Meeting',
      metric: `${totalActivitiesCount} Logged`,
      subLabel: 'Direct Channels',
      color: 'border-emerald-300 text-emerald-800 bg-emerald-50/50',
      activeColor: 'border-emerald-600 bg-emerald-50 text-emerald-950',
    },
    {
      id: 'followup',
      label: 'Follow-Up Engine',
      metric: `${todayDueCount} Due`,
      subLabel: 'Next Steps Locked',
      color: 'border-indigo-300 text-indigo-800 bg-indigo-50/50',
      activeColor: 'border-indigo-600 bg-indigo-50 text-indigo-950',
    },
    {
      id: 'opportunity',
      label: 'Opportunities',
      metric: `${openOppsCount} Open`,
      subLabel: 'Proposals & Pitches',
      color: 'border-cyan-300 text-cyan-800 bg-cyan-50/50',
      activeColor: 'border-cyan-600 bg-cyan-50 text-cyan-950',
    },
    {
      id: 'won-revenue',
      label: 'Closed Won & Attribution',
      metric: formatUGX(wonRevenueUGX),
      subLabel: `${wonOpps.length} Won Contracts`,
      color: 'border-green-400 text-green-900 bg-emerald-50 font-black',
      activeColor: 'border-emerald-700 bg-emerald-100 text-emerald-950',
    }
  ];

  return (
    <div id="revenue-workflow-funnel-bar" className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-orange-600 text-white flex items-center justify-center shadow-xs">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-sm tracking-tight">
              Boona FM Daily Revenue Workflow
            </h3>
            <p className="text-[11px] text-slate-500">
              End-to-end execution pipeline from raw regional leads to closed-won revenue attribution
            </p>
          </div>
        </div>

        {/* Quick Execution Action Triggers */}
        {onOpenQuickAction && (
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-400 uppercase mr-1">Quick Action:</span>
            <button
              onClick={() => onOpenQuickAction('CALL')}
              className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 shadow-2xs"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call Lead</span>
            </button>
            <button
              onClick={() => onOpenQuickAction('WHATSAPP')}
              className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 shadow-2xs"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </button>
            <button
              onClick={() => onOpenQuickAction('MEETING')}
              className="px-2.5 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 shadow-2xs"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Log Meeting</span>
            </button>
          </div>
        )}
      </div>

      {/* Horizontal Flow Steps */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 pt-1">
        {steps.map((step, idx) => {
          const isActive = activeStep === step.id;
          return (
            <div
              key={step.id}
              onClick={() => onSelectStep?.(step.id)}
              className={`p-2.5 rounded-xl border text-left transition-all relative cursor-pointer ${
                isActive ? `${step.activeColor} ring-2 ring-orange-500 shadow-xs` : `${step.color} hover:border-slate-400`
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider opacity-70">
                  0{idx + 1}
                </span>
                {idx < steps.length - 1 && (
                  <ArrowRight className="w-3 h-3 text-slate-400 hidden lg:block" />
                )}
              </div>
              <p className="font-bold text-xs mt-1 truncate">{step.label}</p>
              <p className="text-sm font-black mt-0.5 tracking-tight truncate">{step.metric}</p>
              <p className="text-[10px] opacity-75 truncate">{step.subLabel}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
