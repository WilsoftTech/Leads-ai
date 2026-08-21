import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  Send, 
  Copy, 
  Check, 
  MessageSquare, 
  PhoneCall, 
  Mail, 
  Radio, 
  Calendar, 
  Target, 
  Compass, 
  DollarSign, 
  Layers, 
  ShieldCheck,
  RefreshCw
} from 'lucide-react';
import { Lead, AILeadResearch, AIOpportunity, AICampaignPackage, AIPitchDraft } from '../../types';
import { 
  runAILeadResearch, 
  runAIOpportunityDetection, 
  runAICampaignRecommendation, 
  runAIPitchGenerator 
} from '../../utils/aiService';

interface AIAssistantModuleProps {
  leads: Lead[];
  activeLead: Lead | null;
  onSelectLead: (lead: Lead) => void;
  onOpenProposalWithCampaign?: (campaign: AICampaignPackage) => void;
}

export const AIAssistantModule: React.FC<AIAssistantModuleProps> = ({
  leads,
  activeLead,
  onSelectLead,
  onOpenProposalWithCampaign
}) => {
  const [selectedLeadId, setSelectedLeadId] = useState<string>(activeLead?.id || leads[0]?.id || '');
  const currentLead = leads.find(l => l.id === selectedLeadId) || leads[0];

  const [aiMode, setAiMode] = useState<'RESEARCH' | 'OPPORTUNITIES' | 'CAMPAIGN' | 'PITCH'>('PITCH');
  const [pitchChannel, setPitchChannel] = useState<'WHATSAPP' | 'CALL_SCRIPT' | 'EMAIL'>('WHATSAPP');
  const [pitchTone, setPitchTone] = useState<'LOCAL_WESTERN_UGANDA_FRIENDLY' | 'PROFESSIONAL_EXECUTIVE'>('LOCAL_WESTERN_UGANDA_FRIENDLY');

  const [isLoading, setIsLoading] = useState(false);
  const [researchData, setResearchData] = useState<AILeadResearch | null>(null);
  const [opportunityData, setOpportunityData] = useState<AIOpportunity | null>(null);
  const [campaignData, setCampaignData] = useState<AICampaignPackage | null>(null);
  const [pitchData, setPitchData] = useState<AIPitchDraft | null>(null);

  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (activeLead && activeLead.id !== selectedLeadId) {
      setSelectedLeadId(activeLead.id);
    }
  }, [activeLead]);

  // Generate on lead or mode change if empty
  const handleRunGeneration = async () => {
    if (!currentLead) return;
    setIsLoading(true);
    try {
      if (aiMode === 'RESEARCH') {
        const res = await runAILeadResearch(currentLead);
        setResearchData(res);
      } else if (aiMode === 'OPPORTUNITIES') {
        const res = await runAIOpportunityDetection(currentLead);
        setOpportunityData(res);
      } else if (aiMode === 'CAMPAIGN') {
        const res = await runAICampaignRecommendation(currentLead);
        setCampaignData(res);
      } else if (aiMode === 'PITCH') {
        const res = await runAIPitchGenerator(currentLead, pitchChannel, pitchTone);
        setPitchData(res);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (currentLead) {
      handleRunGeneration();
    }
  }, [selectedLeadId, aiMode, pitchChannel, pitchTone]);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatUGX = (val: number) => {
    if (!val) return 'UGX 0';
    return `UGX ${val.toLocaleString()}`;
  };

  if (!currentLead) {
    return (
      <div className="p-12 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">
        No leads available for AI analysis. Please import or add a lead first.
      </div>
    );
  }

  return (
    <div id="ai-assistant-module-container" className="space-y-4">
      {/* Top Bento Header & Account Selector */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-600 text-white flex items-center justify-center font-bold shadow-sm shadow-orange-300">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-900 text-base tracking-tight">Boona Sales AI Assistant</h3>
              <span className="text-[10px] bg-orange-100 text-orange-800 px-2 py-0.5 rounded font-bold">
                Western UG Broadcast Intelligence
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Generating tailored radio pitches, regional talking points & campaign packages
            </p>
          </div>
        </div>

        {/* Lead Dropdown Selector */}
        <div className="flex items-center gap-2">
          <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Account:</label>
          <select
            value={selectedLeadId}
            onChange={(e) => {
              setSelectedLeadId(e.target.value);
              const found = leads.find(l => l.id === e.target.value);
              if (found) onSelectLead(found);
            }}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 cursor-pointer max-w-xs"
          >
            {leads.map(l => (
              <option key={l.id} value={l.id}>
                {l.companyName} ({l.district} - {l.score.totalScore} pts)
              </option>
            ))}
          </select>

          <button
            onClick={handleRunGeneration}
            disabled={isLoading}
            className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer"
            title="Re-run AI Generation"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Mode Bento Navigation Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          onClick={() => setAiMode('PITCH')}
          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
            aiMode === 'PITCH'
              ? 'bg-orange-50 border-orange-300 shadow-xs'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-2 mb-1">
            <Send className={`w-4 h-4 ${aiMode === 'PITCH' ? 'text-orange-600' : 'text-slate-400'}`} />
            <span className="font-bold text-xs text-slate-900">1. Outreach Drafter</span>
          </div>
          <p className="text-[11px] text-slate-500">WhatsApp, Call Script & Email</p>
        </button>

        <button
          onClick={() => setAiMode('CAMPAIGN')}
          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
            aiMode === 'CAMPAIGN'
              ? 'bg-orange-50 border-orange-300 shadow-xs'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-2 mb-1">
            <Radio className={`w-4 h-4 ${aiMode === 'CAMPAIGN' ? 'text-orange-600' : 'text-slate-400'}`} />
            <span className="font-bold text-xs text-slate-900">2. Campaign Package</span>
          </div>
          <p className="text-[11px] text-slate-500">Spots, LPMs & Show Slots</p>
        </button>

        <button
          onClick={() => setAiMode('OPPORTUNITIES')}
          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
            aiMode === 'OPPORTUNITIES'
              ? 'bg-orange-50 border-orange-300 shadow-xs'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-2 mb-1">
            <Target className={`w-4 h-4 ${aiMode === 'OPPORTUNITIES' ? 'text-orange-600' : 'text-slate-400'}`} />
            <span className="font-bold text-xs text-slate-900">3. Opportunity Radar</span>
          </div>
          <p className="text-[11px] text-slate-500">Seasonal triggers & hooks</p>
        </button>

        <button
          onClick={() => setAiMode('RESEARCH')}
          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
            aiMode === 'RESEARCH'
              ? 'bg-orange-50 border-orange-300 shadow-xs'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-2 mb-1">
            <Compass className={`w-4 h-4 ${aiMode === 'RESEARCH' ? 'text-orange-600' : 'text-slate-400'}`} />
            <span className="font-bold text-xs text-slate-900">4. Lead Deep Profile</span>
          </div>
          <p className="text-[11px] text-slate-500">Western UG footprint & scale</p>
        </button>
      </div>

      {/* Active Output Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        {/* Left Column: Generator Workspace (Span 2) */}
        <div className="lg:col-span-2 space-y-4">
          
          {/* Mode 1: Outreach Drafter */}
          {aiMode === 'PITCH' && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              
              {/* Channel and Tone selectors */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Channel:</span>
                  <div className="flex bg-slate-100 p-0.5 rounded-lg text-xs font-semibold">
                    <button
                      onClick={() => setPitchChannel('WHATSAPP')}
                      className={`px-3 py-1 rounded-md transition-all ${
                        pitchChannel === 'WHATSAPP' ? 'bg-white text-emerald-700 font-bold shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      WhatsApp
                    </button>
                    <button
                      onClick={() => setPitchChannel('CALL_SCRIPT')}
                      className={`px-3 py-1 rounded-md transition-all ${
                        pitchChannel === 'CALL_SCRIPT' ? 'bg-white text-orange-700 font-bold shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      Call Script
                    </button>
                    <button
                      onClick={() => setPitchChannel('EMAIL')}
                      className={`px-3 py-1 rounded-md transition-all ${
                        pitchChannel === 'EMAIL' ? 'bg-white text-blue-700 font-bold shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      Email
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tone:</span>
                  <select
                    value={pitchTone}
                    onChange={(e) => setPitchTone(e.target.value as any)}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-800"
                  >
                    <option value="LOCAL_WESTERN_UGANDA_FRIENDLY">Western UG Friendly (Agandi / Warm)</option>
                    <option value="PROFESSIONAL_EXECUTIVE">Corporate Executive (Kampala Standard)</option>
                  </select>
                </div>
              </div>

              {/* Pitch Output Container */}
              {isLoading ? (
                <div className="py-16 text-center space-y-3">
                  <div className="w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
                  <p className="text-xs text-slate-500 font-medium">Formulating culturally nuanced radio sales pitch...</p>
                </div>
              ) : pitchData ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">
                      {pitchData.subjectOrHeadline}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleCopy(pitchData.outreachDraft)}
                        className="flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copied ? 'Copied' : 'Copy Text'}</span>
                      </button>

                      {pitchChannel === 'WHATSAPP' && currentLead.phone && (
                        <a
                          href={`https://wa.me/${currentLead.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(pitchData.outreachDraft)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Open in WhatsApp</span>
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 font-sans text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {pitchData.outreachDraft}
                  </div>

                  {/* Objections & Counters */}
                  <div className="space-y-2 pt-2">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Anticipated Objections & Rebuttals</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {pitchData.anticipatedObjections.map((obj, i) => (
                        <div key={i} className="p-3 bg-amber-50/70 rounded-xl border border-amber-200/60 text-xs space-y-1">
                          <p className="font-bold text-amber-900">“{obj.objection}”</p>
                          <p className="text-slate-700 text-[11px] leading-snug">{obj.counterPitch}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {/* Mode 2: Campaign Package Recommendation */}
          {aiMode === 'CAMPAIGN' && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">Recommended Boona FM Radio Package</h4>
                  <p className="text-xs text-slate-500">Tailored to account revenue tier and audience habits</p>
                </div>
                {campaignData && onOpenProposalWithCampaign && (
                  <button
                    onClick={() => onOpenProposalWithCampaign(campaignData)}
                    className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    Convert into Formal Proposal →
                  </button>
                )}
              </div>

              {campaignData && (
                <div className="space-y-4">
                  <div className="p-4 bg-orange-50/60 rounded-xl border border-orange-200/80">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-orange-900 uppercase tracking-wider">
                        {campaignData.packageTier}
                      </span>
                      <span className="text-base font-black text-orange-700">
                        {formatUGX(campaignData.estimatedBudgetUGX)}
                      </span>
                    </div>
                    <h5 className="font-bold text-slate-900 text-sm mt-1">{campaignData.campaignName}</h5>
                    <p className="text-xs text-slate-600 mt-1">{campaignData.valuePropositionPitch}</p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-slate-400 font-medium block">Flight Duration</span>
                      <span className="font-bold text-slate-900 text-sm mt-0.5 block">{campaignData.durationWeeks} Weeks</span>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-slate-400 font-medium block">Daily Recorded Spots</span>
                      <span className="font-bold text-slate-900 text-sm mt-0.5 block">{campaignData.dailyRecordedSpots} Spots / Day</span>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-slate-400 font-medium block">Live Mentions (LPM)</span>
                      <span className="font-bold text-slate-900 text-sm mt-0.5 block">{campaignData.dailyLiveMentions} LPM / Day</span>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                      <span className="text-slate-400 font-medium block">Studio Audio Production</span>
                      <span className="font-bold text-green-700 text-sm mt-0.5 block">Included Free</span>
                    </div>
                  </div>

                  {/* Dayparts */}
                  <div className="space-y-2">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Target Broadcast Dayparts</p>
                    <div className="space-y-1.5">
                      {campaignData.dayparts.map((dp, i) => (
                        <div key={i} className="p-2.5 bg-slate-50 rounded-lg text-xs flex items-center justify-between">
                          <span className="font-bold text-slate-800">{dp.daypart}</span>
                          <span className="text-slate-500 text-[11px]">{dp.justification}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Program sponsorships */}
                  <div className="space-y-2">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Sponsorship Integration</p>
                    <div className="flex flex-wrap gap-2">
                      {campaignData.programSponsorships.map((prog, i) => (
                        <span key={i} className="text-xs bg-slate-100 font-semibold text-slate-700 px-3 py-1 rounded-lg">
                          📻 {prog}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Mode 3: Opportunity Radar */}
          {aiMode === 'OPPORTUNITIES' && opportunityData && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <h4 className="font-bold text-slate-900 text-sm">Commercial Trigger Detection</h4>

              <div className="space-y-3">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Seasonal & Regional Triggers</p>
                {opportunityData.seasonalTriggers.map((trig, i) => (
                  <div key={i} className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{trig.title}</span>
                      <span className="text-[10px] font-bold bg-orange-100 text-orange-800 px-2 py-0.5 rounded">
                        {trig.timingWindow}
                      </span>
                    </div>
                    <p className="text-slate-600">{trig.relevanceExplanation}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-3 pt-2">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Commercial Hooks</p>
                {opportunityData.commercialTriggers.map((hook, i) => (
                  <div key={i} className="p-3 bg-slate-50 rounded-xl text-xs space-y-1">
                    <span className="font-semibold text-slate-800">{hook.event}</span>
                    <p className="text-slate-600 italic">“{hook.suggestedHook}”</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Mode 4: Research */}
          {aiMode === 'RESEARCH' && researchData && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <h4 className="font-bold text-slate-900 text-sm">Western Uganda Commercial Footprint</h4>
              <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                {researchData.businessSummary}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 font-medium block">Target Regional Audience</span>
                  <span className="font-semibold text-slate-800 mt-1 block">{researchData.targetAudience}</span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl">
                  <span className="text-slate-400 font-medium block">Estimated Scale Tier</span>
                  <span className="font-bold text-slate-900 mt-1 block">{researchData.estimatedRevenueTier}</span>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Key Product Offerings</p>
                <div className="flex flex-wrap gap-2">
                  {researchData.primaryOfferings.map((off, i) => (
                    <span key={i} className="text-xs bg-slate-100 font-medium text-slate-700 px-2.5 py-1 rounded-lg">
                      • {off}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Account Snapshot Bento Widget (Span 1) */}
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider text-slate-400">
              Account Snapshot
            </h4>
            
            <div>
              <h5 className="font-bold text-slate-900 text-base">{currentLead.companyName}</h5>
              <p className="text-xs text-slate-500">{currentLead.industry} • {currentLead.district}</p>
            </div>

            <div className="p-3 bg-orange-50/70 rounded-xl border border-orange-200/60 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase text-orange-900">Lead Score</span>
                <p className="text-xl font-black text-orange-600">{currentLead.score.totalScore} / 100</p>
              </div>
              <span className="text-xs font-bold bg-orange-200/70 text-orange-900 px-2 py-0.5 rounded-full">
                {currentLead.temperature}
              </span>
            </div>

            <div className="text-xs space-y-2 pt-2 border-t border-slate-100 text-slate-600">
              <div className="flex justify-between">
                <span>Decision Maker:</span>
                <span className="font-bold text-slate-900">{currentLead.contacts[0]?.name || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span>Phone / WhatsApp:</span>
                <span className="font-bold text-slate-900">{currentLead.phone}</span>
              </div>
              <div className="flex justify-between">
                <span>Pipeline Stage:</span>
                <span className="font-bold text-slate-900">{currentLead.pipelineStage}</span>
              </div>
              <div className="flex justify-between">
                <span>Est. Value:</span>
                <span className="font-bold text-emerald-700">{formatUGX(currentLead.estimatedOpportunityUGX)}</span>
              </div>
            </div>
          </div>

          <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-xs space-y-2 text-xs">
            <h5 className="font-bold text-sm text-orange-400 flex items-center gap-1.5">
              <span>Boona FM Selling Tip</span>
            </h5>
            <p className="text-slate-300 leading-relaxed text-[11px]">
              For {currentLead.district} accounts, highlight Boona FM's daily 06:45 AM Runyankore farm bulletins. Over 68% of listeners tune in before leaving for trading centres and garden farms.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
