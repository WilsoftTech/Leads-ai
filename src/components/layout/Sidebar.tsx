import React from 'react';
import { 
  LayoutDashboard, 
  Compass,
  ListOrdered,
  Users, 
  Building2, 
  Contact, 
  Kanban, 
  Sparkles, 
  FileText, 
  Clock, 
  BarChart3, 
  FlaskConical,
  BookOpen,
  Settings, 
  Radio,
  Repeat,
  TrendingUp,
  ShieldCheck,
  Target,
  Zap,
  Gauge
} from 'lucide-react';
import { ActiveTab } from '../../types';


interface SidebarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  leadCount: number;
  hotLeadsCount: number;
  urgentFollowUpsCount: number;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  leadCount,
  hotLeadsCount,
  urgentFollowUpsCount,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  const navItems = [
    { id: 'dashboard' as ActiveTab, label: 'Dashboard', icon: LayoutDashboard },
    { 
      id: 'radar' as ActiveTab, 
      label: 'Opportunity Radar', 
      icon: Compass,
      badge: 'AI Plan',
      badgeColor: 'bg-indigo-100 text-indigo-800'
    },
    { 
      id: 'sales-queue' as ActiveTab, 
      label: 'Sales Queue', 
      icon: ListOrdered,
      badge: hotLeadsCount > 0 ? `${hotLeadsCount} Priority` : undefined,
      badgeColor: 'bg-amber-100 text-amber-800'
    },
    { 
      id: 'leads' as ActiveTab, 
      label: 'Lead Management', 
      icon: Users,
      badge: leadCount > 0 ? leadCount : undefined
    },
    { id: 'companies' as ActiveTab, label: 'Companies', icon: Building2 },
    { id: 'contacts' as ActiveTab, label: 'Contacts', icon: Contact },
    { id: 'pipeline' as ActiveTab, label: 'Sales Pipeline', icon: Kanban },
    { 
      id: 'ai-assistant' as ActiveTab, 
      label: 'AI Assistant', 
      icon: Sparkles,
      highlight: true,
      badge: hotLeadsCount > 0 ? `${hotLeadsCount} Hot` : undefined
    },
    { id: 'proposals' as ActiveTab, label: 'Proposals & Rates', icon: FileText },
    { 
      id: 'activities' as ActiveTab, 
      label: 'Follow-ups & Log', 
      icon: Clock,
      badge: urgentFollowUpsCount > 0 ? urgentFollowUpsCount : undefined,
      badgeColor: 'bg-red-100 text-red-700'
    },
    { id: 'analytics' as ActiveTab, label: 'Analytics', icon: BarChart3 },
    { 
      id: 'experiments' as ActiveTab, 
      label: 'Controlled Experiments', 
      icon: FlaskConical,
      badge: 'Phase 8',
      badgeColor: 'bg-indigo-100 text-indigo-700'
    },
    { 
      id: 'knowledge' as ActiveTab, 
      label: 'Knowledge & Intel', 
      icon: BookOpen,
      badge: 'Phase 9',
      badgeColor: 'bg-emerald-100 text-emerald-800'
    },
    { 
      id: 'forecast' as ActiveTab, 
      label: 'Revenue Forecasting', 
      icon: BarChart3,
      badge: 'Phase 10',
      badgeColor: 'bg-indigo-100 text-indigo-800'
    },
    { 
      id: 'retention' as ActiveTab, 
      label: 'Retention & Economics', 
      icon: Repeat,
      badge: 'Phase 13',
      badgeColor: 'bg-emerald-100 text-emerald-800'
    },
    { 
      id: 'strategy' as ActiveTab, 
      label: 'Portfolio Strategy', 
      icon: TrendingUp,
      badge: 'Phase 14',
      badgeColor: 'bg-indigo-100 text-indigo-800'
    },
    { 
      id: 'command-center' as ActiveTab, 
      label: 'Executive Command Center', 
      icon: ShieldCheck,
      badge: 'Phase 16',
      badgeColor: 'bg-indigo-600 text-white'
    },
    { 
      id: 'planning' as ActiveTab, 
      label: 'Commercial Planning', 
      icon: Target,
      badge: 'Phase 17',
      badgeColor: 'bg-emerald-600 text-white'
    },
    { 
      id: 'execution' as ActiveTab, 
      label: 'Commercial Execution', 
      icon: Zap,
      badge: 'Phase 18',
      badgeColor: 'bg-orange-600 text-white'
    },
    { 
      id: 'performance' as ActiveTab, 
      label: 'Commercial Performance', 
      icon: Gauge,
      badge: 'Phase 19',
      badgeColor: 'bg-blue-600 text-white'
    },
    { id: 'settings' as ActiveTab, label: 'Settings & Rates', icon: Settings },

  ];

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        id="app-sidebar"
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col h-full shrink-0 select-none transition-transform duration-200 ease-in-out ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-orange-600 rounded-xl flex items-center justify-center text-white font-black text-xl italic shadow-sm shadow-orange-300">
              B
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="font-bold text-base tracking-tight text-slate-900 leading-none">BOONA AI</h1>
                <span className="text-[10px] bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded font-bold">91.8 FM</span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">Western Uganda Sales AI</p>
            </div>
          </div>
        </div>

        {/* Broadcast Live Indicator */}
        <div className="px-3 pt-2.5 pb-1">
          <div className="flex items-center justify-between px-3 py-1.5 bg-slate-50 border border-slate-200/70 rounded-xl text-xs text-slate-600">
            <div className="flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-orange-600 animate-pulse" />
              <span className="font-medium text-[11px]">Boona FM On-Air</span>
            </div>
            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Commercial Desk</span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                id={`nav-btn-${item.id}`}
                onClick={() => {
                  setActiveTab(item.id);
                  if (onCloseMobile) onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-orange-50 text-orange-700 font-bold shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon
                    className={`w-4 h-4 ${
                      isActive
                        ? 'text-orange-600'
                        : item.highlight
                        ? 'text-orange-500'
                        : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </div>
                {item.badge && (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      item.badgeColor || (isActive ? 'bg-orange-200/70 text-orange-800' : 'bg-slate-100 text-slate-600')
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Phase 1 System Health Indicator */}
        <div className="p-3 border-t border-slate-100">
          <div className="bg-slate-900 rounded-xl p-3 text-white shadow-2xs">
            <div className="flex items-center justify-between mb-1">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Phase 1 Foundation</p>
              <span className="text-[9px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded font-mono">v1.0</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                <span className="text-xs font-bold text-slate-100">Prisma / Auth</span>
              </div>
              <span className="text-[10px] text-emerald-400 font-bold">Active</span>
            </div>
            <p className="text-[10px] text-slate-400 mt-1 leading-tight">
              PostgreSQL schema & JWT session active
            </p>
          </div>
        </div>
      </aside>
    </>
  );
};
