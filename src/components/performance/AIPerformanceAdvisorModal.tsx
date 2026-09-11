import React from 'react';
import { AIPerformanceAdvisorBrief } from '../../types';
import {
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Info,
  X,
  FileText,
  Clock,
} from 'lucide-react';

interface AIPerformanceAdvisorModalProps {
  brief: AIPerformanceAdvisorBrief;
  onClose: () => void;
}

export const AIPerformanceAdvisorModal: React.FC<AIPerformanceAdvisorModalProps> = ({
  brief,
  onClose,
}) => {
  const epistemicBadge: Record<string, { bg: string; text: string }> = {
    FACT: { bg: 'bg-emerald-100', text: 'text-emerald-800' },
    OBSERVATION: { bg: 'bg-blue-100', text: 'text-blue-800' },
    INFERENCE: { bg: 'bg-purple-100', text: 'text-purple-800' },
    RECOMMENDATION: { bg: 'bg-amber-100', text: 'text-amber-800' },
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-5 border border-slate-200 my-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900">AI Commercial Performance Advisor</h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800">
                  Advisory & Grounded
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Generated at {new Date(brief.generatedAt).toLocaleTimeString()} • Confidence: {brief.confidence}%
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Executive Summary */}
        <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
            Executive Synthesis
          </span>
          <p className="text-xs text-slate-800 leading-relaxed">
            {brief.executivePerformanceSummary}
          </p>
        </div>

        {/* Epistemic Claims Breakdown */}
        <div className="space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-900 block">
            Audited Epistemic Claims & Grounded Verification
          </span>
          <div className="space-y-2">
            {brief.claims.map((claim, idx) => {
              const badge = epistemicBadge[claim.type] || epistemicBadge.FACT;
              return (
                <div key={idx} className="p-3 bg-white border border-slate-200 rounded-lg space-y-1 text-xs">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${badge.bg} ${badge.text}`}>
                      {claim.tag}
                    </span>
                    <span className="font-semibold text-slate-900">{claim.statement}</span>
                  </div>
                  {claim.groundingEvidence && (
                    <span className="text-[11px] text-slate-500 block pl-2 border-l-2 border-slate-200 mt-1">
                      Evidence: {claim.groundingEvidence}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Forecast & Plan Guidance */}
        <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-4 text-xs space-y-1">
          <span className="font-bold text-blue-900 block">Forecast & Continuous Plan Guidance:</span>
          <p className="text-slate-700 leading-relaxed">{brief.forecastAndPlanGuidance}</p>
        </div>

        {/* Advisory Invariant Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Advisory Only • Non-authoritative AI synthesis • CRM remains single financial source of truth</span>
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold text-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
