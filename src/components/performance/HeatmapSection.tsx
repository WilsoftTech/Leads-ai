import React, { useState } from 'react';
import { CommercialPerformanceHeatmap } from '../../types';
import {
  MapPin,
  Radio,
  Users,
  Building2,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';

interface HeatmapSectionProps {
  heatmap: CommercialPerformanceHeatmap;
}

export const HeatmapSection: React.FC<HeatmapSectionProps> = ({ heatmap }) => {
  const [activeTab, setActiveTab] = useState<'territories' | 'products' | 'salespeople' | 'accounts'>('territories');

  return (
    <div id="performance-heatmap-section" className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <span className="px-2.5 py-0.5 rounded bg-blue-100 text-blue-800 text-xs font-bold">
              Multi-Dimensional Variance Matrix
            </span>
            <h3 className="text-xl font-bold text-slate-900 mt-1">
              Commercial Performance Heatmap & Pacing Breakdown
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Territory, product, salesperson, and strategic account commercial yield across Southwestern Uganda
            </p>
          </div>

          {/* Sub-tabs */}
          <div className="flex items-center bg-slate-100 p-1 rounded-lg">
            <button
              onClick={() => setActiveTab('territories')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                activeTab === 'territories' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Territories ({heatmap.territories.length})
            </button>
            <button
              onClick={() => setActiveTab('products')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                activeTab === 'products' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Products ({heatmap.products.length})
            </button>
            <button
              onClick={() => setActiveTab('salespeople')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                activeTab === 'salespeople' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Salespeople ({heatmap.salespeople.length})
            </button>
            <button
              onClick={() => setActiveTab('accounts')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                activeTab === 'accounts' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Accounts ({heatmap.strategicAccounts.length})
            </button>
          </div>
        </div>

        {/* View 1: Territories */}
        {activeTab === 'territories' && (
          <div className="pt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-2.5 px-4">District Territory</th>
                  <th className="py-2.5 px-4">Monthly Quota</th>
                  <th className="py-2.5 px-4">Realized Revenue</th>
                  <th className="py-2.5 px-4">Pacing Status</th>
                  <th className="py-2.5 px-4">Active Pipeline</th>
                  <th className="py-2.5 px-4">Execution Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {heatmap.territories.map((t) => (
                  <tr key={t.territory} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>{t.territory} District</span>
                    </td>
                    <td className="py-3 px-4">UGX {(t.targetUGX / 1_000_000).toFixed(1)}M</td>
                    <td className="py-3 px-4 font-bold text-slate-900">
                      UGX {(t.realizedUGX / 1_000_000).toFixed(1)}M
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        t.pacingStatus === 'ON_TRACK' ? 'bg-emerald-100 text-emerald-800' : t.pacingStatus === 'WATCH' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {t.pacingStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">UGX {(t.pipelineUGX / 1_000_000).toFixed(1)}M</td>
                    <td className="py-3 px-4 font-medium text-purple-700">{t.executionRatePercent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* View 2: Products */}
        {activeTab === 'products' && (
          <div className="pt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-2.5 px-4">Broadcast Product Category</th>
                  <th className="py-2.5 px-4">Target Allocation</th>
                  <th className="py-2.5 px-4">Realized Revenue</th>
                  <th className="py-2.5 px-4">Conversion Rate</th>
                  <th className="py-2.5 px-4">YoY Growth</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {heatmap.products.map((p) => (
                  <tr key={p.product} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900 flex items-center gap-1.5">
                      <Radio className="w-3.5 h-3.5 text-slate-400" />
                      <span>{p.productName}</span>
                    </td>
                    <td className="py-3 px-4">UGX {(p.targetUGX / 1_000_000).toFixed(1)}M</td>
                    <td className="py-3 px-4 font-bold text-slate-900">
                      UGX {(p.realizedUGX / 1_000_000).toFixed(1)}M
                    </td>
                    <td className="py-3 px-4">{p.conversionPercent}%</td>
                    <td className="py-3 px-4 font-bold text-emerald-600">+{p.growthPercent}%</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        p.pacingStatus === 'ON_TRACK' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {p.pacingStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* View 3: Salespeople */}
        {activeTab === 'salespeople' && (
          <div className="pt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-2.5 px-4">Salesperson</th>
                  <th className="py-2.5 px-4">Monthly Quota</th>
                  <th className="py-2.5 px-4">Realized Revenue</th>
                  <th className="py-2.5 px-4">Attainment %</th>
                  <th className="py-2.5 px-4">Task Completion</th>
                  <th className="py-2.5 px-4">Pacing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {heatmap.salespeople.map((rep) => (
                  <tr key={rep.repId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>{rep.repName}</span>
                    </td>
                    <td className="py-3 px-4">UGX {(rep.quotaUGX / 1_000_000).toFixed(1)}M</td>
                    <td className="py-3 px-4 font-bold text-slate-900">
                      UGX {(rep.realizedUGX / 1_000_000).toFixed(1)}M
                    </td>
                    <td className="py-3 px-4 font-bold text-blue-600">{rep.attainmentPercent}%</td>
                    <td className="py-3 px-4">{rep.taskCompletionPercent}%</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        rep.pacingStatus === 'ON_TRACK' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {rep.pacingStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* View 4: Strategic Accounts */}
        {activeTab === 'accounts' && (
          <div className="pt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-2.5 px-4">Key Commercial Advertiser</th>
                  <th className="py-2.5 px-4">Realized Contract Value</th>
                  <th className="py-2.5 px-4">Health Index</th>
                  <th className="py-2.5 px-4">Renewal Risk</th>
                  <th className="py-2.5 px-4">Expansion Potential</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {heatmap.strategicAccounts.map((acc) => (
                  <tr key={acc.accountId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" />
                      <span>{acc.accountName}</span>
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900">
                      UGX {(acc.realizedUGX / 1_000_000).toFixed(1)}M
                    </td>
                    <td className="py-3 px-4 font-bold text-purple-700">{acc.healthScore}/100</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        acc.renewalRiskLevel === 'LOW' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {acc.renewalRiskLevel} RISK
                      </span>
                    </td>
                    <td className="py-3 px-4 text-emerald-600 font-bold">
                      +UGX {(acc.expansionPotentialUGX / 1_000_000).toFixed(1)}M
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
