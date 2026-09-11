import React from 'react';
import { ExecutiveAttentionItem } from '../../types';
import {
  AlertOctagon,
  AlertTriangle,
  Clock,
  DollarSign,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';

interface ExecutiveAttentionSectionProps {
  attentionQueue: ExecutiveAttentionItem[];
  onTakeAction?: (item: ExecutiveAttentionItem) => void;
}

export const ExecutiveAttentionSection: React.FC<ExecutiveAttentionSectionProps> = ({
  attentionQueue,
  onTakeAction,
}) => {
  const severityBadge: Record<string, { bg: string; text: string; border: string }> = {
    CRITICAL: { bg: 'bg-red-100', text: 'text-red-800', border: 'border-red-300' },
    HIGH: { bg: 'bg-orange-100', text: 'text-orange-800', border: 'border-orange-300' },
    MEDIUM: { bg: 'bg-amber-100', text: 'text-amber-800', border: 'border-amber-300' },
    LOW: { bg: 'bg-blue-100', text: 'text-blue-800', border: 'border-blue-300' },
  };

  return (
    <div id="executive-attention-section" className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 text-xs font-bold">
                Executive Risk Funnel
              </span>
              <span className="text-xs text-slate-500 font-medium">
                {attentionQueue.length} Active High-Impact Risk Items
              </span>
            </div>
            <h3 className="text-xl font-bold text-slate-900 mt-1">
              Executive Attention Engine & Escalation Queue
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Rank-ordered commercial risk signals prioritized deterministically by severity, financial exposure, and urgency
            </p>
          </div>
        </div>

        {/* Attention Queue Items */}
        <div className="divide-y divide-slate-100 mt-4">
          {attentionQueue.map((item, idx) => {
            const badge = severityBadge[item.severity] || severityBadge.HIGH;

            return (
              <div
                key={item.id}
                id={`attention-item-${item.id}`}
                className="py-4 first:pt-2 last:pb-2 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
              >
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black text-slate-400">#{idx + 1}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badge.bg} ${badge.text} ${badge.border}`}>
                      {item.severity}
                    </span>
                    <span className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-bold">
                      {item.category.replace(/_/g, ' ')}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">
                      Target: {item.targetEntityName}
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-slate-900">{item.title}</h4>
                  <p className="text-xs text-slate-600">{item.evidence}</p>

                  <div className="bg-slate-50 p-2.5 rounded-md text-xs text-slate-700">
                    <span className="font-bold text-slate-900">Recommended Executive Action:</span> {item.recommendedAction}
                  </div>
                </div>

                <div className="flex md:flex-col items-end justify-between md:justify-center gap-2 shrink-0 text-right">
                  <div>
                    <span className="text-xs font-black text-red-600 block">
                      UGX {(item.financialImpactUGX / 1_000_000).toFixed(1)}M Exposure
                    </span>
                    <span className="text-[11px] text-slate-400 block">
                      Due: {item.dueAt.split('T')[0]} ({item.urgency})
                    </span>
                  </div>

                  {onTakeAction && (
                    <button
                      onClick={() => onTakeAction(item)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded text-xs font-bold transition-all shadow-2xs"
                    >
                      <span>Take Action</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
