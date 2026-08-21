import React from 'react';
import { 
  Building2, 
  Contact, 
  BarChart3, 
  Database, 
  ShieldCheck, 
  Sparkles,
  ArrowRight,
  Radio
} from 'lucide-react';
import { ActiveTab, AuthUser } from '../../types';

interface ModulePlaceholderProps {
  module: ActiveTab;
  user: AuthUser;
}

export const ModulePlaceholder: React.FC<ModulePlaceholderProps> = ({ module, user }) => {
  const getModuleConfig = () => {
    switch (module) {
      case 'companies':
        return {
          title: 'Company Directory & Parent Accounts',
          badge: 'Phase 1 Schema Ready',
          description: 'Normalized corporate profiles, parent-subsidiary hierarchies, and de-duplication registry for Western Uganda business groups.',
          icon: Building2,
          iconColor: 'text-indigo-600 bg-indigo-50 border-indigo-100',
          schemaEntities: ['Company (id, normalizedName, industry, annualBudgetEstUGX, isArchived)'],
          capabilities: [
            'Automated company de-duplication (matching stripped legal suffixes Ltd/Enterprises)',
            'Multi-branch location linking (Bushenyi, Mbarara, Kampala HQ, Ishaka)',
            'Estimated annual advertising budget aggregation in UGX',
          ],
          futurePhase: 'Phase 2 Intelligence Integration',
        };
      case 'contacts':
        return {
          title: 'Marketing Decision-Makers & Key Contacts',
          badge: 'Phase 1 Schema Ready',
          description: 'Comprehensive directory of marketing directors, brand managers, and business owners across Ankole & Kigezi sub-regions.',
          icon: Contact,
          iconColor: 'text-emerald-600 bg-emerald-50 border-emerald-100',
          schemaEntities: ['Contact (id, name, phone, normalizedPhone, whatsapp, decisionRole, preferredLanguage)'],
          capabilities: [
            'E.164 phone normalization (+256 regional format compliance)',
            'Decision role hierarchy (Decision Maker, Influencer, Gatekeeper)',
            'Language preference profiling (Runyankore-Rukiga, English, Luganda)',
          ],
          futurePhase: 'Phase 3 Direct Outreach Assistant',
        };
      case 'analytics':
        return {
          title: 'Commercial Analytics & Revenue Cockpit',
          badge: 'Phase 4 Analytics',
          description: 'Real-time sales velocity, quota pacing, rep performance metrics, and broadcast package yield analytics for Boona FM management.',
          icon: BarChart3,
          iconColor: 'text-purple-600 bg-purple-50 border-purple-100',
          schemaEntities: ['Opportunity (amountUGX, probability, stage)', 'Campaign (spots, flightDates)'],
          capabilities: [
            'Sales rep monthly quota tracking (15M / 45M UGX milestones)',
            'Broadcast daypart revenue yield (Morning Show, Prime Drive, Agro-Business hour)',
            'Pipeline conversion velocity across 10 deal stages',
          ],
          futurePhase: 'Phase 4 Commercial Hardening',
        };
      default:
        return {
          title: 'Module Specification',
          badge: 'Architectural Foundation',
          description: 'Technical foundation established in Prisma database schema and backend API layer.',
          icon: Database,
          iconColor: 'text-slate-600 bg-slate-50 border-slate-100',
          schemaEntities: ['Prisma Client Singleton', 'PostgreSQL Data Layer'],
          capabilities: ['RBAC access verification', 'Audit trail recording'],
          futurePhase: 'Next Phase',
        };
    }
  };

  const config = getModuleConfig();
  const Icon = config.icon;

  return (
    <div className="space-y-6 max-w-4xl mx-auto py-4">
      {/* Module Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start gap-4">
          <div className={`p-3.5 rounded-2xl border ${config.iconColor}`}>
            <Icon className="w-8 h-8" />
          </div>

          <div className="space-y-2 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">{config.title}</h2>
              <span className="bg-orange-100 text-orange-800 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full">
                {config.badge}
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
              {config.description}
            </p>
          </div>
        </div>
      </div>

      {/* Grid of Architectural Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Database Foundation Ready */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-xs uppercase tracking-wider">
            <Database className="w-4 h-4 text-orange-600" />
            <span>Database Schema & Models</span>
          </div>
          <p className="text-xs text-slate-500">
            Relational tables and indexes defined in <code className="text-orange-700 bg-orange-50 px-1 py-0.5 rounded font-mono text-[11px]">prisma/schema.prisma</code>:
          </p>
          <div className="space-y-2">
            {config.schemaEntities.map((entity, idx) => (
              <div key={idx} className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-mono text-slate-700">
                {entity}
              </div>
            ))}
          </div>
        </div>

        {/* Planned Capabilities */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-xs uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Phase Milestones & Capabilities</span>
          </div>
          <ul className="space-y-2 text-xs text-slate-600">
            {config.capabilities.map((cap, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-orange-600 mt-1.5 shrink-0" />
                <span>{cap}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Operator Session Context */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-orange-400">
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-200">Active Operator:</span>
              <span className="text-xs text-orange-400 font-bold">{user.name}</span>
              <span className="bg-slate-800 text-[10px] font-bold px-1.5 py-0.5 rounded text-slate-300">
                {user.role}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Scheduled for activation in {config.futurePhase} (following strict Phase Roadmap discipline).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-slate-300 bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700">
          <Sparkles className="w-3.5 h-3.5 text-orange-400" />
          <span>Foundation Verified</span>
        </div>
      </div>
    </div>
  );
};
