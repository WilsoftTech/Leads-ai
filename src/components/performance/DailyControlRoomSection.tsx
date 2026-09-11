import React from 'react';
import {
  DailyCommercialControlRoom,
  PerformanceCorrectiveAction,
} from '../../types';
import {
  DollarSign,
  TrendingUp,
  AlertCircle,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  ShieldCheck,
  Zap,
} from 'lucide-react';

interface DailyControlRoomSectionProps {
  controlRoom: DailyCommercialControlRoom;
  onSelectAction?: (action: PerformanceCorrectiveAction) => void;
}

export const DailyControlRoomSection: React.FC<DailyControlRoomSectionProps> = ({
  controlRoom,
  onSelectAction,
}) => {
  const { revenue, pipeline, execution, retention, forecast } = controlRoom;

  return (
    <div id="daily-control-room-section" className="space-y-6">
      {/* Run Rate & Pace Header Card */}
      <div className="bg-slate-900 text-white rounded-xl p-6 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Daily Control Loop Active
              </span>
            </div>
            <h3 className="text-xl font-bold tracking-tight text-white mt-1">
              Station Daily Revenue & Execution Run Rate
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Target vs Actual real-time monitoring across Western Uganda broadcast operations
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="bg-slate-800 px-3.5 py-2 rounded-lg border border-slate-700 text-right">
              <span className="text-[11px] uppercase font-semibold text-slate-400 block">Daily Required Run Rate</span>
              <span className="text-lg font-black text-amber-400">
                UGX {((revenue.dailyRequiredRunRateUGX || 0) / 1_000_000).toFixed(2)}M / day
              </span>
            </div>
            <div className="bg-slate-800 px-3.5 py-2 rounded-lg border border-slate-700 text-right">
              <span className="text-[11px] uppercase font-semibold text-slate-400 block">Pacing Status</span>
              <span className="text-lg font-black text-emerald-400">
                {revenue.pacingStatus} ({revenue.pacingPercent.toFixed(1)}%)
              </span>
            </div>
          </div>
        </div>

        {/* 4 Primary Control Gauges */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-5">
          <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/60">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Authoritative Won</span>
            <span className="text-2xl font-black text-white mt-1 block">
              UGX {(revenue.actualRevenueUGX / 1_000_000).toFixed(2)}M
            </span>
            <span className="text-[11px] text-slate-400 mt-1 block">
              Target to date: UGX {(revenue.targetToDateUGX / 1_000_000).toFixed(2)}M
            </span>
          </div>

          <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/60">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Remaining Revenue Gap</span>
            <span className="text-2xl font-black text-amber-400 mt-1 block">
              UGX {(revenue.revenueGapUGX / 1_000_000).toFixed(2)}M
            </span>
            <span className="text-[11px] text-slate-400 mt-1 block">
              Pipeline multiple: {pipeline.pipelineCoverageRatio}x
            </span>
          </div>

          <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/60">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Active Pipeline</span>
            <span className="text-2xl font-black text-white mt-1 block">
              UGX {(pipeline.activePipelineUGX / 1_000_000).toFixed(2)}M
            </span>
            <span className="text-[11px] text-emerald-400 mt-1 block">
              Weighted: UGX {(pipeline.weightedPipelineUGX / 1_000_000).toFixed(2)}M
            </span>
          </div>

          <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/60">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Execution Tasks Due</span>
            <span className="text-2xl font-black text-white mt-1 block">
              {execution.tasksDueTodayCount} Today
            </span>
            <span className="text-[11px] text-red-400 mt-1 block">
              {execution.overdueTasksCount} overdue tasks
            </span>
          </div>
        </div>
      </div>

      {/* Operational Pulse Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Pipeline & Stalled Deals Box */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-600" />
              <h4 className="text-sm font-bold text-slate-900">Pipeline Velocity Pulse</h4>
            </div>
            <span className="text-xs bg-amber-50 text-amber-700 px-2 py-0.5 rounded font-bold">
              {pipeline.stalledOpportunitiesCount} Stalled
            </span>
          </div>
          <div className="space-y-3 pt-3">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500">Stalled Opportunities Exposure:</span>
              <span className="font-bold text-slate-900">
                UGX {(pipeline.stalledOpportunitiesValueUGX / 1_000_000).toFixed(1)}M
              </span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500">Overdue Follow-ups:</span>
              <span className="font-bold text-red-600">{pipeline.overdueFollowUpsCount} overdue</span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500">Pipeline Multiple:</span>
              <span className="font-bold text-emerald-600">{pipeline.pipelineCoverageRatio}x gap coverage</span>
            </div>
          </div>
        </div>

        {/* Retention & Renewal Risks */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <h4 className="text-sm font-bold text-slate-900">Retention & Renewal Pulse</h4>
            </div>
            <span className="text-xs bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded font-bold">
              {retention.renewalsApproaching30DaysCount} in 30d
            </span>
          </div>
          <div className="space-y-3 pt-3">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500">Total Revenue at Risk:</span>
              <span className="font-bold text-amber-600">
                UGX {(retention.revenueAtRiskUGX / 1_000_000).toFixed(1)}M
              </span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500">Expansion Pipeline:</span>
              <span className="font-bold text-slate-900">
                UGX {(retention.expansionPipelineUGX / 1_000_000).toFixed(1)}M ({retention.expansionOpportunitiesCount} deals)
              </span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500">Overdue Renewals:</span>
              <span className="font-bold text-emerald-600">{retention.renewalsOverdueCount} overdue</span>
            </div>
          </div>
        </div>

        {/* Forecast & Confidence */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              <h4 className="text-sm font-bold text-slate-900">Forecast Alignment</h4>
            </div>
            <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-bold">
              {forecast.forecastConfidenceScore}% Conf
            </span>
          </div>
          <div className="space-y-3 pt-3">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500">Weighted Forecast:</span>
              <span className="font-bold text-slate-900">
                UGX {(forecast.currentForecastUGX / 1_000_000).toFixed(1)}M
              </span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500">Projected Quota Gap:</span>
              <span className="font-bold text-slate-900">
                UGX {(forecast.quotaGapUGX / 1_000_000).toFixed(1)}M
              </span>
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500">Weekly Forecast Movement:</span>
              <span className="font-bold text-emerald-600">
                +{((forecast.forecastMovementUGX || 0) / 1_000_000).toFixed(1)}M ({forecast.movementDirection})
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Top Urgent Corrective Actions Table */}
      {controlRoom.topUrgentActions.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
          <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3">
            Top Priority Operational Interventions ({controlRoom.topUrgentActions.length})
          </h4>
          <div className="divide-y divide-slate-100">
            {controlRoom.topUrgentActions.map((action) => (
              <div
                key={action.id}
                onClick={() => onSelectAction && onSelectAction(action)}
                className="py-3 flex items-center justify-between gap-4 hover:bg-slate-50 rounded-lg px-2 transition-all cursor-pointer"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                      action.priority === 'URGENT' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                    }`}>
                      {action.priority}
                    </span>
                    <span className="text-xs font-bold text-slate-900">{action.title}</span>
                  </div>
                  <p className="text-xs text-slate-500">{action.description}</p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-xs font-bold text-slate-900 block">
                    UGX {(action.expectedImpactUGX / 1_000_000).toFixed(1)}M
                  </span>
                  <span className="text-[11px] text-slate-400">Due: {action.dueDate.split('T')[0]} ({action.ownerName})</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
