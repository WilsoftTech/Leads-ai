import React, { useState } from 'react';
import {
  WeeklyBusinessReviewSummary,
  UserRole,
} from '../../types';
import {
  Calendar,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  Lock,
  Trophy,
  AlertCircle,
  MapPin,
  Radio,
  UserCheck,
  FileCheck,
} from 'lucide-react';

interface WbrSectionProps {
  wbr: WeeklyBusinessReviewSummary;
  userRole?: UserRole;
  onFinalizeReview: (reviewId: string) => Promise<void>;
}

export const WbrSection: React.FC<WbrSectionProps> = ({
  wbr,
  userRole = 'SALES_MANAGER',
  onFinalizeReview,
}) => {
  const [isFinalizing, setIsFinalizing] = useState(false);
  const isManagerOrAdmin = userRole === 'ADMIN' || userRole === 'SALES_MANAGER';

  const handleFinalize = async () => {
    if (!isManagerOrAdmin) return;
    setIsFinalizing(true);
    try {
      await onFinalizeReview(wbr.id);
    } finally {
      setIsFinalizing(false);
    }
  };

  return (
    <div id="wbr-section" className="space-y-6">
      {/* Header with Finalize Action */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
              wbr.status === 'FINALIZED' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
            }`}>
              {wbr.status === 'FINALIZED' ? 'FINALIZED & LOCKED' : 'IN REVIEW'}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              Reviewer: {wbr.reviewedByName} ({wbr.reviewedByUserRole})
            </span>
          </div>
          <h3 className="text-xl font-bold text-slate-900 mt-1">
            Weekly Business Review (WBR) Operating Cadence
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Cadence review for Southwestern Uganda broadcast sales operations • Period: {wbr.period}
          </p>
        </div>

        {wbr.status !== 'FINALIZED' && isManagerOrAdmin && (
          <button
            onClick={handleFinalize}
            disabled={isFinalizing}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all shadow-sm"
          >
            <Lock className="w-4 h-4" />
            {isFinalizing ? 'Finalizing Review...' : 'Finalize & Lock WBR'}
          </button>
        )}
      </div>

      {/* 4 Top WBR Synthesis Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Weekly Target</span>
          <span className="text-xl font-black text-slate-900 mt-1 block">
            UGX {(wbr.revenuePerformance.weeklyProRataTargetUGX / 1_000_000).toFixed(1)}M
          </span>
          <span className="text-xs text-slate-500 mt-1 block">
            Realized: UGX {(wbr.revenuePerformance.weeklyRealizedUGX / 1_000_000).toFixed(1)}M ({wbr.revenuePerformance.weeklyAttainmentPercent.toFixed(1)}%)
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Pipeline Delta</span>
          <span className="text-xl font-black text-emerald-600 mt-1 block">
            +UGX {(wbr.pipelineMovement.deltaPipelineUGX / 1_000_000).toFixed(1)}M
          </span>
          <span className="text-xs text-slate-500 mt-1 block">
            {wbr.pipelineMovement.newOpportunitiesCount} new deals, {wbr.pipelineMovement.stagedProgressionCount} advanced
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Forecast Movement</span>
          <span className="text-xl font-black text-blue-600 mt-1 block">
            +UGX {(wbr.forecastMovement.movementUGX / 1_000_000).toFixed(1)}M
          </span>
          <span className="text-xs text-slate-500 mt-1 block">
            Current: UGX {(wbr.forecastMovement.currentForecastUGX / 1_000_000).toFixed(1)}M ({wbr.forecastMovement.confidenceScore}% conf)
          </span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Execution Velocity</span>
          <span className="text-xl font-black text-purple-600 mt-1 block">
            {wbr.executionVelocity.velocityCompletionRate.toFixed(1)}%
          </span>
          <span className="text-xs text-slate-500 mt-1 block">
            {wbr.executionVelocity.tasksCompletedCount} of {wbr.executionVelocity.tasksAssignedCount} tasks completed
          </span>
        </div>
      </div>

      {/* Grid: Wins & Losses vs Rep Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Key Commercial Wins & Losses */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              <h4 className="text-sm font-bold text-slate-900">Key Closed-Won Commercial Wins</h4>
            </div>
            <span className="text-xs font-semibold text-emerald-600">Authoritative</span>
          </div>
          <div className="space-y-3">
            {wbr.keyWins.map((win) => (
              <div key={win.opportunityId} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div>
                  <span className="text-xs font-bold text-slate-900 block">{win.clientName}</span>
                  <span className="text-[11px] text-slate-500">{win.title} • {win.repName}</span>
                </div>
                <span className="text-xs font-black text-emerald-700">
                  +UGX {(win.amountUGX / 1_000_000).toFixed(1)}M
                </span>
              </div>
            ))}
          </div>

          {wbr.keyLosses.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <h5 className="text-xs font-bold text-slate-700">Recent Commercial Losses & Reason</h5>
              {wbr.keyLosses.map((loss) => (
                <div key={loss.opportunityId} className="p-2.5 bg-red-50/50 rounded-lg text-xs flex justify-between items-center">
                  <div>
                    <span className="font-semibold text-slate-900 block">{loss.clientName}</span>
                    <span className="text-[11px] text-slate-500">{loss.reason} ({loss.repName})</span>
                  </div>
                  <span className="font-bold text-red-600">
                    UGX {(loss.amountUGX / 1_000_000).toFixed(1)}M
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Rep Weekly Performance Leaderboard */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-blue-600" />
              <h4 className="text-sm font-bold text-slate-900">Salesperson Attainment & Execution</h4>
            </div>
            <span className="text-xs text-slate-400">Weekly Pace</span>
          </div>

          <div className="space-y-3">
            {wbr.repLeaderboard.map((rep) => (
              <div key={rep.repId} className="p-3 bg-slate-50 rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">{rep.repName}</span>
                  <span className="text-xs font-black text-slate-900">
                    UGX {(rep.realizedUGX / 1_000_000).toFixed(1)}M / {(rep.quotaUGX / 1_000_000).toFixed(1)}M
                  </span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-blue-600 h-1.5 rounded-full"
                    style={{ width: `${Math.min(100, rep.attainmentPercent)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Attainment: {rep.attainmentPercent.toFixed(1)}%</span>
                  <span>Execution Score: {rep.executionScore}/100</span>
                  <span className="font-semibold text-emerald-600">{rep.pacingStatus}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
