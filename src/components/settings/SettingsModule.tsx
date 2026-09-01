import React, { useState } from 'react';
import { Settings, DollarSign, Radio, Shield, Sparkles, Check } from 'lucide-react';

export const SettingsModule: React.FC = () => {
  const [primeSpotRate, setPrimeSpotRate] = useState(180000);
  const [offPeakSpotRate, setOffPeakSpotRate] = useState(140000);
  const [liveMentionRate, setLiveMentionRate] = useState(220000);
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div id="settings-module-container" className="space-y-4">
      {/* Rate Card Settings Bento Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <h3 className="font-bold text-slate-900 text-base">Boona FM 91.8 Standard Rate Cards</h3>
            <p className="text-xs text-slate-500">Commercial spot and Live Presenter Mention (LPM) base rates in UGX</p>
          </div>
          <button
            onClick={handleSave}
            className="flex items-center gap-1.5 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            {saved ? <Check className="w-3.5 h-3.5" /> : null}
            <span>{saved ? 'Saved Rates' : 'Save Changes'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
            <span className="font-bold text-slate-800 block">Prime 30s Spot (Morning / Evening Drive)</span>
            <p className="text-[11px] text-slate-500">06:00-09:00 & 17:00-20:00</p>
            <div className="flex items-center gap-2 pt-1">
              <span className="text-slate-400 font-bold">UGX</span>
              <input
                type="number"
                value={primeSpotRate}
                onChange={(e) => setPrimeSpotRate(Number(e.target.value))}
                className="w-full bg-white border border-slate-300 rounded-lg p-2 font-bold text-slate-900"
              />
            </div>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
            <span className="font-bold text-slate-800 block">Off-Peak 30s Spot (Mid-Morning / Night)</span>
            <p className="text-[11px] text-slate-500">10:00-16:00 & 21:00-23:00</p>
            <div className="flex items-center gap-2 pt-1">
              <span className="text-slate-400 font-bold">UGX</span>
              <input
                type="number"
                value={offPeakSpotRate}
                onChange={(e) => setOffPeakSpotRate(Number(e.target.value))}
                className="w-full bg-white border border-slate-300 rounded-lg p-2 font-bold text-slate-900"
              />
            </div>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
            <span className="font-bold text-slate-800 block">Live Presenter Mention (LPM 45s)</span>
            <p className="text-[11px] text-slate-500">Read on-air by Lead Station Host</p>
            <div className="flex items-center gap-2 pt-1">
              <span className="text-slate-400 font-bold">UGX</span>
              <input
                type="number"
                value={liveMentionRate}
                onChange={(e) => setLiveMentionRate(Number(e.target.value))}
                className="w-full bg-white border border-slate-300 rounded-lg p-2 font-bold text-slate-900"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 7-Dimension Scoring Weight Specifications */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-4 text-xs">
        <h4 className="font-bold text-slate-900 text-sm">Deterministic 7-Dimension Scoring Model Weights</h4>
        <p className="text-slate-500">
          Implemented strictly per Section 4 of the Boona Sales AI Specification:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="font-bold text-slate-800 block">1. Market Fit</span>
            <span className="text-orange-600 font-black text-base block mt-0.5">20 Pts Max</span>
            <p className="text-[11px] text-slate-500 mt-1">B2C mass-market broadcast applicability</p>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="font-bold text-slate-800 block">2. Advertising Need</span>
            <span className="text-orange-600 font-black text-base block mt-0.5">20 Pts Max</span>
            <p className="text-[11px] text-slate-500 mt-1">Seasonal urgency, intakes, harvests</p>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="font-bold text-slate-800 block">3. Western UG Relevance</span>
            <span className="text-orange-600 font-black text-base block mt-0.5">20 Pts Max</span>
            <p className="text-[11px] text-slate-500 mt-1">Core broadcast territory alignment</p>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="font-bold text-slate-800 block">4. Company Potential</span>
            <span className="text-slate-800 font-black text-base block mt-0.5">15 Pts Max</span>
            <p className="text-[11px] text-slate-500 mt-1">Enterprise vs SME budget capacity</p>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="font-bold text-slate-800 block">5. Growth Signals</span>
            <span className="text-slate-800 font-black text-base block mt-0.5">10 Pts Max</span>
            <p className="text-[11px] text-slate-500 mt-1">New branches, grants, hiring</p>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="font-bold text-slate-800 block">6. Marketing Activity</span>
            <span className="text-slate-800 font-black text-base block mt-0.5">10 Pts Max</span>
            <p className="text-[11px] text-slate-500 mt-1">Demonstrated media literacy</p>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="font-bold text-slate-800 block">7. Contact Availability</span>
            <span className="text-slate-800 font-black text-base block mt-0.5">5 Pts Max</span>
            <p className="text-[11px] text-slate-500 mt-1">Verified direct phone on record</p>
          </div>

          <div className="p-3 bg-orange-50 rounded-xl border border-orange-200">
            <span className="font-bold text-orange-900 block">Total Maximum</span>
            <span className="text-orange-700 font-black text-base block mt-0.5">100 Pts</span>
            <p className="text-[11px] text-orange-800 mt-1">Zero-capital deterministic ranking</p>
          </div>
        </div>
      </div>
    </div>
  );
};
