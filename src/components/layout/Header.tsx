import React from 'react';
import { Upload, Plus, Search, MapPin, Menu } from 'lucide-react';
import { ActiveTab, AuthUser } from '../../types';
import { UserMenu } from './UserMenu';
import { NotificationCenter } from './NotificationCenter';

interface HeaderProps {
  activeTab: ActiveTab;
  onOpenImportModal: () => void;
  onOpenNewLeadModal: () => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedDistrict: string;
  setSelectedDistrict: (d: string) => void;
  districts: string[];
  user: AuthUser;
  onLogout: () => void;
  onSwitchDemoRole: (role: 'SALES_REP' | 'SALES_MANAGER' | 'ADMIN') => void;
  onToggleMobileSidebar: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onOpenImportModal,
  onOpenNewLeadModal,
  searchQuery,
  setSearchQuery,
  selectedDistrict,
  setSelectedDistrict,
  districts,
  user,
  onLogout,
  onSwitchDemoRole,
  onToggleMobileSidebar,
}) => {
  const getTabTitle = () => {
    switch (activeTab) {
      case 'dashboard':
        return { title: 'Sales Intelligence Dashboard', subtitle: 'Western Uganda & Kampala Advertising Markets' };
      case 'leads':
        return { title: 'Lead Management Directory', subtitle: 'Deterministic Scoring & Regional Qualification' };
      case 'companies':
        return { title: 'Company Accounts & Groups', subtitle: 'Parent Organizations & Regional Branches' };
      case 'contacts':
        return { title: 'Marketing Decision-Makers', subtitle: 'Directors, Brand Managers & Gatekeepers' };
      case 'pipeline':
        return { title: 'Broadcast Sales Pipeline', subtitle: '10-Stage Opportunity Radar & Deal Velocity' };
      case 'ai-assistant':
        return { title: 'Boona AI Sales Assistant', subtitle: 'Radio Campaigns, Pitch Scripts & Western UG Angles' };
      case 'proposals':
        return { title: 'Proposals & Rate Studio', subtitle: '30s Spots, Live Mentions & Custom Quotations in UGX' };
      case 'activities':
        return { title: 'Interaction Diary & Follow-ups', subtitle: 'Calls, Meetings, WhatsApp Outreach Notes' };
      case 'analytics':
        return { title: 'Commercial Analytics Cockpit', subtitle: 'Quota Tracking, Daypart Yield & Rep Performance' };
      case 'settings':
        return { title: 'Station Configuration', subtitle: 'Boona FM 92.9 Rate Cards & Scoring Thresholds' };
      default:
        return { title: 'Boona Sales AI', subtitle: 'Western Uganda Broadcast Sales' };
    }
  };

  const { title, subtitle } = getTabTitle();

  return (
    <header id="app-header" className="bg-white border-b border-slate-200 px-4 py-3 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Mobile Toggle & Page Title */}
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleMobileSidebar}
            className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            <Menu className="w-4 h-4" />
          </button>

          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight leading-tight">
              {title}
            </h2>
            <p className="text-slate-500 text-xs font-medium hidden sm:block">
              {subtitle}
            </p>
          </div>
        </div>

        {/* Right: Filters, Search, Actions, Notifications, User Menu */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* District Filter Quick Selector */}
          <div className="relative hidden md:block">
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700">
              <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0" />
              <select
                id="header-district-select"
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value)}
                className="bg-transparent border-none text-slate-800 text-xs font-bold focus:outline-none cursor-pointer pr-1"
              >
                <option value="ALL">All Districts (Western UG)</option>
                {districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Global Search */}
          <div className="relative hidden xl:block">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="header-search-input"
              type="text"
              placeholder="Search leads, companies..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 w-44 shadow-2xs font-medium"
            />
          </div>

          {/* Action Buttons */}
          <button
            id="btn-import-csv"
            onClick={onOpenImportModal}
            className="flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold shadow-2xs transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">Import CSV</span>
          </button>

          <button
            id="btn-new-lead"
            onClick={onOpenNewLeadModal}
            className="flex items-center gap-1 px-3 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-2xs shadow-orange-500/20 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Lead</span>
          </button>

          {/* Notification Center */}
          <NotificationCenter />

          {/* Authenticated User Menu */}
          <UserMenu
            user={user}
            onLogout={onLogout}
            onSwitchDemoRole={onSwitchDemoRole}
          />
        </div>
      </div>
    </header>
  );
};
