import React from 'react';
import {
  RootCauseDiagnosis,
  PerformanceCorrectiveAction,
} from '../../types';
import {
  AlertTriangle,
  FileSearch,
  ArrowRight,
  ShieldAlert,
  Info,
  Layers,
  Sparkles,
  Zap,
} from 'lucide-react';

interface RootCausesSectionProps {
  rootCauses: RootCauseDiagnosis[];
  onCreateActionFromDiagnosis?: (diagnosis: RootCauseDiagnosis) => void;
}

export const RootCausesSection: React.FC<RootCausesSectionProps> = ({
  rootCauses,
  onCreateActionFromDiagnosis,
}) => {
  const severityColors: Record<string, { bg: string; text: string; border: string }> = {
    CRITICAL: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
    HIGH: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
    MEDIUM: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
    LOW: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  };

  const epistemicColors: Record<string, { bg: string; text: string }> = {
    FACT: { bg: 'bg-emerald-100', text: 'text-emerald-800' },
    OBSERVATION: { bg: 'bg-blue-100', text: 'text-blue-800' },
    INFERENCE: { bg: 'bg-purple-100', text: 'text-purple-800' },
    RECOMMENDATION: { bg: 'bg-amber-100', text: 'text-amber-800' },
  };

  return (
    <div id="root-causes-section" className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 text-xs font-bold">
                Deterministic Diagnosis Engine
              </span>
              <span className="text-xs text-slate-500 font-medium">
                {rootCauses.length} Active System Diagnoses
              </span>
            </div>
            <h3 className="text-xl font-bold text-slate-900 mt-1">
              Commercial Performance Root-Cause Classifications
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Automated root-cause analysis isolating pipeline drags, sales cycle surges, and territory pacing gaps
            </p>
          </div>
        </div>

        {/* Diagnosis Cards */}
        <div className="divide-y divide-slate-100 mt-4">
          {rootCauses.map((rc) => {
            const sevStyle = severityColors[rc.severity] || severityColors.MEDIUM;
            const epiStyle = epistemicColors[rc.epistemicClassification] || epistemicColors.OBSERVATION;

            return (
              <div key={rc.id} id={`rc-card-${rc.id}`} className="py-5 first:pt-2 last:pb-2 space-y-3">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className={`px-2.5 py-0.5 rounded text-xs font-bold border ${sevStyle.bg} ${sevStyle.text} ${sevStyle.border}`}>
                      {rc.severity}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${epiStyle.bg} ${epiStyle.text}`}>
                      [{rc.epistemicClassification}]
                    </span>
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      {rc.classification.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      Financial Exposure: UGX {(rc.financialImpactUGX / 1_000_000).toFixed(1)}M
                    </span>
                    <span className="text-xs text-slate-400">({rc.confidence}% confidence)</span>
                  </div>
                </div>

                <div>
                  <h4 className="text-base font-bold text-slate-900">{rc.title}</h4>
                  <p className="text-xs text-slate-600 mt-1">
                    <span className="font-semibold text-slate-700">Target Entity:</span> {rc.targetEntityName} ({rc.targetEntityType}) • Source: {rc.sourceModule}
                  </p>
                </div>

                {/* Evidence List */}
                <div className="bg-slate-50 rounded-lg p-3 space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                    Observed Grounded Evidence
                  </span>
                  <ul className="list-disc list-inside space-y-0.5 text-xs text-slate-600">
                    {rc.evidence.map((ev, idx) => (
                      <li key={idx}>{ev}</li>
                    ))}
                  </ul>
                </div>

                {/* Recommended Remediation & Action CTA */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-blue-50/50 border border-blue-100 rounded-lg p-3">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 block">
                      Recommended Operational Remediation
                    </span>
                    <p className="text-xs text-slate-800 font-medium">
                      {rc.recommendedRemediation}
                    </p>
                  </div>
                  {onCreateActionFromDiagnosis && (
                    <button
                      onClick={() => onCreateActionFromDiagnosis(rc)}
                      className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all shadow-2xs"
                    >
                      <span>Create Action Plan</span>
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
