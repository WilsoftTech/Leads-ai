import React, { useState } from 'react';
import { 
  Sparkles, 
  X, 
  ShieldAlert, 
  TrendingUp, 
  AlertTriangle, 
  MapPin, 
  Activity as ActivityIcon, 
  CheckCircle2, 
  RefreshCw,
  Info,
  Phone,
  MessageSquare,
  Calendar
} from 'lucide-react';
import { AISalesManagerBrief } from '../../types';
import { formatUGX } from '../../utils/salesIntelligenceEngine';

interface AISalesManagerBriefModalProps {
  isOpen: boolean;
  onClose: () => void;
  brief: AISalesManagerBrief | null;
  isLoading: boolean;
  onRefresh: () => void;
  onActionClick?: (account: string, actionType: string) => void;
}

export const AISalesManagerBriefModal: React.FC<AISalesManagerBriefModalProps> = ({
  isOpen,
  onClose,
  brief,
  isLoading,
  onRefresh,
  onActionClick,
}) => {
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'RISKS' | 'OPPORTUNITIES' | 'TERRITORY' | 'RECOMMENDATIONS'>('OVERVIEW');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 md:p-6">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-900 via-slate-900 to-amber-950 text-white px-6 py-5 flex items-center justify-between border-b border-indigo-800/40">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/20 text-amber-300 rounded-xl border border-amber-500/30">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight text-white">AI Sales Manager Daily Brief</h2>
                <span className="px-2 py-0.5 text-xs font-semibold bg-amber-400/20 text-amber-300 border border-amber-400/30 rounded-full">
                  Advisory Decision Support
                </span>
              </div>
              <p className="text-xs text-indigo-200 mt-0.5">
                Strategic commercial guidance for Boona 92.9 FM Western Uganda operations
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={onRefresh}
              disabled={isLoading}
              className="px-3 py-1.5 text-xs font-medium text-indigo-100 bg-white/10 hover:bg-white/20 rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              {isLoading ? 'Generating...' : 'Refresh AI'}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Subheader Navigation */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 flex gap-2 overflow-x-auto text-sm font-medium text-slate-600">
          {[
            { id: 'OVERVIEW', label: 'Executive Summary & Priorities' },
            { id: 'RISKS', label: `Risks (${brief?.risks.length || 0})` },
            { id: 'OPPORTUNITIES', label: `Opportunities (${brief?.opportunities.length || 0})` },
            { id: 'TERRITORY', label: 'Territory & Activity Insights' },
            { id: 'RECOMMENDATIONS', label: `Action Items (${brief?.recommendations.length || 0})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-3 px-3 border-b-2 font-medium whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'border-indigo-600 text-indigo-600 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {isLoading ? (
            <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-12 h-12 rounded-full border-3 border-indigo-600 border-t-transparent animate-spin" />
              <p className="text-sm font-semibold text-slate-700">Synthesizing CRM Signals & Pipeline Health...</p>
              <p className="text-xs text-slate-500 max-w-sm">
                Analyzing regional accounts across Mbarara, Kigezi, and Ankole corridors using deterministic radar data.
              </p>
            </div>
          ) : !brief ? (
            <div className="py-16 text-center text-slate-500">
              <Info className="w-8 h-8 mx-auto text-slate-400 mb-2" />
              <p className="text-sm">No manager brief available. Click refresh to generate today's briefing.</p>
            </div>
          ) : (
            <>
              {/* Tab 1: Overview & Priorities */}
              {activeTab === 'OVERVIEW' && (
                <div className="space-y-6">
                  {/* Executive Summary Card */}
                  <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-5">
                    <div className="flex items-center gap-2 mb-2">
                      <Sparkles className="w-4 h-4 text-indigo-600" />
                      <h3 className="text-sm font-bold text-indigo-950 uppercase tracking-wide">Daily Commercial Digest</h3>
                    </div>
                    <p className="text-slate-800 text-sm leading-relaxed font-normal">
                      {brief.summary}
                    </p>
                  </div>

                  {/* Top Strategic Priorities */}
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-amber-600" />
                      Immediate Management Priorities
                    </h3>
                    <div className="grid gap-3">
                      {brief.priorities.map((pri, idx) => (
                        <div key={idx} className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs hover:border-indigo-300 transition-colors">
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center">
                                  {idx + 1}
                                </span>
                                <h4 className="text-sm font-bold text-slate-900">{pri.title}</h4>
                                {pri.expectedValueUGX && (
                                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-xs font-semibold">
                                    {formatUGX(pri.expectedValueUGX)}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-600 mt-1 pl-7">{pri.rationale}</p>
                            </div>
                            <button
                              onClick={() => onActionClick && onActionClick(pri.targetAccount, pri.suggestedAction)}
                              className="shrink-0 px-3 py-1 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors"
                            >
                              Action Deal
                            </button>
                          </div>
                          <div className="mt-2.5 pt-2.5 border-t border-slate-100 pl-7 text-xs text-slate-500 flex items-center gap-1.5">
                            <span className="font-semibold text-slate-700">Recommended Next Step:</span> {pri.suggestedAction}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 2: Risks & Stalls */}
              {activeTab === 'RISKS' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Identified Commercial Risks & Slippage</h3>
                    <span className="text-xs text-slate-500">Ranked by severity</span>
                  </div>
                  {brief.risks.length === 0 ? (
                    <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-xl text-slate-500 text-xs">
                      No high-severity risks identified in today's pipeline.
                    </div>
                  ) : (
                    brief.risks.map((risk, idx) => (
                      <div 
                        key={idx} 
                        className={`border rounded-xl p-4 ${
                          risk.severity === 'HIGH' 
                            ? 'bg-red-50/50 border-red-200' 
                            : risk.severity === 'MEDIUM'
                            ? 'bg-amber-50/50 border-amber-200'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2">
                            <AlertTriangle className={`w-4 h-4 ${risk.severity === 'HIGH' ? 'text-red-600' : 'text-amber-600'}`} />
                            <h4 className="text-sm font-bold text-slate-900">{risk.title}</h4>
                          </div>
                          <span className={`px-2 py-0.5 text-xs font-bold rounded ${
                            risk.severity === 'HIGH' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {risk.severity} RISK
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mb-2">
                          <span className="font-semibold">Target Account / Region:</span> {risk.accountOrTerritory}
                        </p>
                        <p className="text-xs text-slate-700 mb-2 bg-white/60 p-2.5 rounded-lg border border-slate-200/60">
                          <span className="font-semibold text-slate-800">Evidence:</span> {risk.evidence}
                        </p>
                        <div className="text-xs text-emerald-800 bg-emerald-50/80 p-2.5 rounded-lg border border-emerald-200 flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                          <div>
                            <span className="font-semibold">Mitigation Strategy:</span> {risk.mitigationAdvice}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Tab 3: Opportunities */}
              {activeTab === 'OPPORTUNITIES' && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Strategic Campaign Growth Angles</h3>
                  <div className="grid gap-3">
                    {brief.opportunities.map((opp, idx) => (
                      <div key={idx} className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
                        <div className="flex items-start justify-between gap-3 mb-2">
                          <div>
                            <h4 className="text-sm font-bold text-slate-900">{opp.title}</h4>
                            <p className="text-xs text-slate-600 mt-0.5">
                              <span className="font-semibold">Target Sector:</span> {opp.targetAccount}
                            </p>
                          </div>
                          <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold">
                            {formatUGX(opp.potentialUGX)}
                          </span>
                        </div>
                        <div className="space-y-1.5 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg">
                          <p><span className="font-semibold text-slate-800">Key Regional Trigger:</span> {opp.keyTrigger}</p>
                          <p><span className="font-semibold text-slate-800">Pitch Strategy:</span> {opp.strategy}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 4: Territory & Activity */}
              {activeTab === 'TERRITORY' && (
                <div className="space-y-6">
                  {/* Territory Insights */}
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-indigo-600" />
                      Territory Intelligence
                    </h3>
                    <div className="grid gap-3">
                      {brief.territoryInsights.map((t, idx) => (
                        <div key={idx} className="bg-white border border-slate-200 rounded-xl p-4">
                          <div className="flex items-center justify-between mb-1.5">
                            <h4 className="text-sm font-bold text-slate-900">{t.territory}</h4>
                            <span className="px-2 py-0.5 text-xs font-semibold bg-indigo-50 text-indigo-700 rounded">
                              {t.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mb-1.5">{t.observation}</p>
                          <p className="text-xs text-indigo-900 font-medium bg-indigo-50/50 p-2 rounded border border-indigo-100">
                            Recommendation: {t.recommendation}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Activity Channel Insights */}
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                      <ActivityIcon className="w-4 h-4 text-emerald-600" />
                      Channel Velocity Insights
                    </h3>
                    <div className="grid gap-3">
                      {brief.activityInsights.map((act, idx) => (
                        <div key={idx} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-700 space-y-1">
                          <p className="font-semibold text-slate-900">{act.observation}</p>
                          <p className="text-slate-600">{act.metricContext}</p>
                          <p className="text-emerald-800 font-medium pt-1">
                            Action: {act.recommendation}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 5: Action Recommendations */}
              {activeTab === 'RECOMMENDATIONS' && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Prescribed Action Items for Management</h3>
                  <div className="grid gap-3">
                    {brief.recommendations.map((rec, idx) => (
                      <div key={idx} className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 text-xs font-bold bg-slate-100 text-slate-700 rounded">
                              {rec.category}
                            </span>
                            <span className="text-xs text-slate-500 font-medium">Assigned: {rec.owner}</span>
                          </div>
                          <h4 className="text-sm font-bold text-slate-900">{rec.action}</h4>
                          <p className="text-xs text-slate-600">{rec.impact}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Uncertainties & Caveats */}
                  {brief.uncertainties.length > 0 && (
                    <div className="mt-6 bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-600 space-y-1.5">
                      <div className="flex items-center gap-1.5 font-bold text-slate-700">
                        <Info className="w-3.5 h-3.5" />
                        AI Advisory Caveats & Data Constraints
                      </div>
                      <ul className="list-disc pl-5 space-y-0.5 text-slate-500">
                        {brief.uncertainties.map((u, i) => (
                          <li key={i}>{u}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-100 border-t border-slate-200 px-6 py-3.5 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
            <span>Strictly Advisory: Sales Rep & Manager Retain 100% Decision Authority</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 text-white font-medium rounded-lg hover:bg-slate-800 transition-colors"
          >
            Close Brief
          </button>
        </div>

      </div>
    </div>
  );
};
