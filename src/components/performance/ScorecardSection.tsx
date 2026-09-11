import React from 'react';
import {
  CommercialPerformanceScorecard,
  ScorecardDimensionMetric,
  ScorecardDimensionKey,
} from '../../types';
import {
  Award,
  TrendingUp,
  TrendingDown,
  Minus,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  BarChart3,
  Layers,
  Sparkles,
} from 'lucide-react';

interface ScorecardSectionProps {
  scorecard: CommercialPerformanceScorecard;
  onSelectDimension?: (dimensionKey: ScorecardDimensionKey) => void;
}

export const ScorecardSection: React.FC<ScorecardSectionProps> = ({
  scorecard,
  onSelectDimension,
}) => {
  const gradeColors: Record<string, { bg: string; text: string; border: string }> = {
    EXEMPLARY: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
    HEALTHY: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
    ADEQUATE: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
    WATCH: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
    CRITICAL: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
  };

  const currentGradeStyle = gradeColors[scorecard.grade] || gradeColors.HEALTHY;
  const dimensionList = Object.values(scorecard.dimensions);

  return (
    <div id="performance-scorecard-section" className="space-y-6">
      {/* Top Hero KPI Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-center">
          {/* Main Composite Score */}
          <div className="flex items-center gap-5 lg:border-r lg:border-slate-200 lg:pr-6">
            <div className="relative w-24 h-24 rounded-2xl bg-slate-900 text-white flex flex-col items-center justify-center shadow-md">
              <span className="text-3xl font-black tracking-tight">{scorecard.overallScore.toFixed(1)}</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">/ 100</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded-md text-xs font-bold border ${currentGradeStyle.bg} ${currentGradeStyle.text} ${currentGradeStyle.border}`}>
                  {scorecard.grade}
                </span>
                <span className="flex items-center text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">
                  <TrendingUp className="w-3.5 h-3.5 mr-1" />
                  {scorecard.trend}
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 mt-1">Station Performance Index</h3>
              <p className="text-xs text-slate-500 mt-0.5">Composite across 11 commercial operational dimensions</p>
            </div>
          </div>

          {/* Revenue Attainment Pillar */}
          <div className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Revenue Attainment</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {scorecard.dimensions.revenueAttainment.score.toFixed(1)}%
              </span>
              <span className="text-xs text-slate-500">
                (UGX {(Number(scorecard.dimensions.revenueAttainment.rawMetrics?.realizedUGX || 0) / 1_000_000).toFixed(1)}M Won)
              </span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2 mt-2 overflow-hidden">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, scorecard.dimensions.revenueAttainment.score)}%` }}
              />
            </div>
          </div>

          {/* Pipeline Coverage Pillar */}
          <div className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Pipeline Multiple</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {scorecard.dimensions.pipelineCoverage.rawMetrics?.coverageRatio || 2.85}x
              </span>
              <span className="text-xs text-slate-500">vs remaining gap</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2 mt-2 overflow-hidden">
              <div
                className="bg-emerald-600 h-2 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, scorecard.dimensions.pipelineCoverage.score)}%` }}
              />
            </div>
          </div>

          {/* Execution Velocity Pillar */}
          <div className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Execution Velocity</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {scorecard.dimensions.executionCompletion.score.toFixed(1)}%
              </span>
              <span className="text-xs text-slate-500">task adherence</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2 mt-2 overflow-hidden">
              <div
                className="bg-purple-600 h-2 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, scorecard.dimensions.executionCompletion.score)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Dimension Breakdown Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            11 Operational Scorecard Dimensions (Mathematically Weighted)
          </h4>
          <span className="text-xs text-slate-500">Sum of Weights = 1.00 (100%)</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {dimensionList.map((dim) => {
            const style = gradeColors[dim.grade] || gradeColors.ADEQUATE;
            return (
              <div
                key={dim.key}
                id={`dim-card-${dim.key}`}
                onClick={() => onSelectDimension && onSelectDimension(dim.key)}
                className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs hover:border-slate-300 transition-all cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold text-slate-900 truncate">{dim.name}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${style.bg} ${style.text} ${style.border}`}>
                      {dim.grade}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed mb-3">
                    {dim.description}
                  </p>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Dimension Score:</span>
                    <span className="font-bold text-slate-900">{dim.score.toFixed(1)} / 100</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Weight & Contribution:</span>
                    <span className="font-medium text-slate-700">
                      {(dim.weight * 100).toFixed(0)}% weight → +{dim.weightedScore.toFixed(1)} pts
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-slate-900 h-1.5 rounded-full"
                      style={{ width: `${Math.min(100, dim.score)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                    <span>Source: {dim.sourceModule}</span>
                    <span className="font-semibold text-blue-600">Inspect →</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
