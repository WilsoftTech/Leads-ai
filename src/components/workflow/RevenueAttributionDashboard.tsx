import React, { useState, useMemo } from 'react';
import { 
  Trophy, 
  TrendingUp, 
  DollarSign, 
  Calendar, 
  MapPin, 
  Radio, 
  User, 
  Award, 
  Sparkles, 
  Filter, 
  CheckCircle2, 
  Building2,
  FileText,
  BarChart3,
  Layers
} from 'lucide-react';
import { Opportunity, Lead, UserRole } from '../../types';
import { formatUGX, STANDARD_PRODUCT_SERVICES } from '../../utils/salesIntelligenceEngine';

interface RevenueAttributionDashboardProps {
  opportunities: Opportunity[];
  leads: Lead[];
  currentUserRole?: UserRole;
  currentUserId?: string;
  onSelectLead?: (lead: Lead) => void;
  onSelectOpportunity?: (opp: Opportunity) => void;
}

export const RevenueAttributionDashboard: React.FC<RevenueAttributionDashboardProps> = ({
  opportunities,
  leads,
  currentUserRole = 'SALES_REP',
  currentUserId,
  onSelectLead,
  onSelectOpportunity
}) => {
  const [selectedDistrict, setSelectedDistrict] = useState<string>('ALL');
  const [selectedProduct, setSelectedProduct] = useState<string>('ALL');

  // Filter won opportunities
  const wonOpps = useMemo(() => {
    let list = opportunities.filter(o => o.stage === 'WON');
    if (selectedDistrict !== 'ALL') {
      list = list.filter(o => o.district === selectedDistrict);
    }
    if (selectedProduct !== 'ALL') {
      list = list.filter(o => o.productService === selectedProduct);
    }
    return list;
  }, [opportunities, selectedDistrict, selectedProduct]);

  const totalWonRevenueUGX = wonOpps.reduce((sum, o) => sum + Number(o.amountUGX || 0), 0);
  const totalWonDealsCount = wonOpps.length;
  const avgWonDealSizeUGX = totalWonDealsCount > 0 ? Math.round(totalWonRevenueUGX / totalWonDealsCount) : 0;

  // Station monthly target attainment
  const stationMonthlyTargetUGX = 120000000;
  const stationAttainmentPercent = Math.min(100, Math.round((totalWonRevenueUGX / stationMonthlyTargetUGX) * 100));

  // Breakdown by Sales Rep
  const repAttribution = useMemo(() => {
    const map: Record<string, { name: string; wonUGX: number; count: number; quotaUGX: number }> = {};
    wonOpps.forEach(o => {
      const rep = o.assignedSalesperson || 'Willis Karugaba';
      if (!map[rep]) {
        map[rep] = { name: rep, wonUGX: 0, count: 0, quotaUGX: 15000000 };
      }
      map[rep].wonUGX += Number(o.amountUGX || 0);
      map[rep].count += 1;
    });
    return Object.values(map).sort((a, b) => b.wonUGX - a.wonUGX);
  }, [wonOpps]);

  // Breakdown by District
  const districtAttribution = useMemo(() => {
    const map: Record<string, { district: string; wonUGX: number; count: number }> = {};
    wonOpps.forEach(o => {
      const d = o.district || 'Mbarara';
      if (!map[d]) {
        map[d] = { district: d, wonUGX: 0, count: 0 };
      }
      map[d].wonUGX += Number(o.amountUGX || 0);
      map[d].count += 1;
    });
    return Object.values(map).sort((a, b) => b.wonUGX - a.wonUGX);
  }, [wonOpps]);

  // Breakdown by Broadcast Product
  const productAttribution = useMemo(() => {
    const map: Record<string, { product: string; wonUGX: number; count: number }> = {};
    wonOpps.forEach(o => {
      const p = o.productService || 'SPOT_CAMPAIGN';
      if (!map[p]) {
        map[p] = { product: p, wonUGX: 0, count: 0 };
      }
      map[p].wonUGX += Number(o.amountUGX || 0);
      map[p].count += 1;
    });
    return Object.values(map).sort((a, b) => b.wonUGX - a.wonUGX);
  }, [wonOpps]);

  return (
    <div id="revenue-attribution-dashboard" className="space-y-6">
      {/* Top Headline Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-md">
                <Trophy className="w-4 h-4" />
              </div>
              <span className="text-xs font-black uppercase tracking-widest text-emerald-400">
                Commercial Revenue Attribution
              </span>
            </div>
            <h1 className="text-3xl font-black tracking-tight text-white">
              {formatUGX(totalWonRevenueUGX)}
            </h1>
            <p className="text-xs text-slate-300">
              Total Closed Won Contract Revenue from {totalWonDealsCount} Broadcast Deals across Western Uganda
            </p>
          </div>

          {/* Station Target Attainment Bar */}
          <div className="bg-white/10 backdrop-blur-md p-4 rounded-xl border border-white/10 min-w-[240px] space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Boona FM Station Target</span>
              <span className="font-black text-emerald-400">{stationAttainmentPercent}%</span>
            </div>
            <div className="w-full h-2.5 bg-white/20 rounded-full overflow-hidden">
              <div 
                className="h-full bg-emerald-400 rounded-full transition-all duration-500"
                style={{ width: `${stationAttainmentPercent}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Won: {formatUGX(totalWonRevenueUGX)}</span>
              <span>Target: {formatUGX(stationMonthlyTargetUGX)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Grid of Key Attribution Insights */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Sales Rep Quota Performance */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-blue-600" />
              <h3 className="font-bold text-slate-900 text-sm">Rep Quota Attainment</h3>
            </div>
            <span className="text-[11px] font-bold text-slate-400">15M UGX / Rep</span>
          </div>

          <div className="space-y-3">
            {repAttribution.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No won deals attributed to reps yet.</p>
            ) : (
              repAttribution.map(rep => {
                const percent = Math.min(100, Math.round((rep.wonUGX / rep.quotaUGX) * 100));
                return (
                  <div key={rep.name} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold text-slate-800">{rep.name}</span>
                      <span className="font-black text-blue-600">{formatUGX(rep.wonUGX)} ({percent}%)</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all ${
                          percent >= 100 ? 'bg-emerald-500' : percent >= 60 ? 'bg-blue-500' : 'bg-amber-500'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-slate-400">{rep.count} closed contracts</p>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Territory / District Revenue Distribution */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-orange-600" />
              <h3 className="font-bold text-slate-900 text-sm">Regional Attribution</h3>
            </div>
            <span className="text-[11px] font-bold text-slate-400">By District</span>
          </div>

          <div className="space-y-2.5">
            {districtAttribution.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No regional attribution recorded yet.</p>
            ) : (
              districtAttribution.map(d => {
                const percent = totalWonRevenueUGX > 0 ? Math.round((d.wonUGX / totalWonRevenueUGX) * 100) : 0;
                return (
                  <div key={d.district} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{d.district}</p>
                      <p className="text-[10px] text-slate-500">{d.count} airtime contracts</p>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-slate-900">{formatUGX(d.wonUGX)}</p>
                      <p className="text-[10px] font-bold text-orange-600">{percent}% share</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Broadcast Product Type Breakdown */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-purple-600" />
              <h3 className="font-bold text-slate-900 text-sm">Product Share</h3>
            </div>
            <span className="text-[11px] font-bold text-slate-400">Airtime Formats</span>
          </div>

          <div className="space-y-2.5">
            {productAttribution.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No broadcast products closed yet.</p>
            ) : (
              productAttribution.map(p => {
                const prodInfo = STANDARD_PRODUCT_SERVICES.find(sp => sp.key === p.product);
                const percent = totalWonRevenueUGX > 0 ? Math.round((p.wonUGX / totalWonRevenueUGX) * 100) : 0;
                return (
                  <div key={p.product} className="p-2.5 bg-purple-50/50 border border-purple-100 rounded-xl text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="font-bold text-purple-950 truncate">{prodInfo?.label || p.product}</span>
                      <span className="font-black text-purple-900 shrink-0 ml-2">{formatUGX(p.wonUGX)}</span>
                    </div>
                    <div className="flex justify-between text-[10px] text-purple-700">
                      <span>{p.count} campaigns</span>
                      <span className="font-bold">{percent}% of total</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Won Contracts Ledger */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Closed Won Airtime Contracts Ledger</h3>
            <p className="text-xs text-slate-500">Live transaction records attributing revenue to reps, districts, and broadcast schedules</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-100">
              <tr>
                <th className="px-4 py-3">Client & Opportunity</th>
                <th className="px-4 py-3">District</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Sales Rep</th>
                <th className="px-4 py-3">Contract Value</th>
                <th className="px-4 py-3">Closed Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {wonOpps.map(opp => (
                <tr key={opp.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-3.5">
                    <p className="font-bold text-slate-900">{opp.companyName}</p>
                    <p className="text-[11px] text-slate-500">{opp.title}</p>
                  </td>
                  <td className="px-4 py-3.5 font-medium text-slate-700">{opp.district || 'Mbarara'}</td>
                  <td className="px-4 py-3.5">
                    <span className="px-2 py-0.5 bg-purple-50 text-purple-800 rounded font-bold text-[10px]">
                      {opp.productService}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 font-bold text-slate-800">{opp.assignedSalesperson}</td>
                  <td className="px-4 py-3.5 font-black text-emerald-700">{formatUGX(opp.amountUGX)}</td>
                  <td className="px-4 py-3.5 text-slate-500 text-[11px]">
                    {opp.actualCloseDate ? opp.actualCloseDate.slice(0, 10) : 'Recent'}
                  </td>
                </tr>
              ))}
              {wonOpps.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                    No closed won opportunities recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
