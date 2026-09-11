import React, { useState, useEffect, useMemo } from 'react';
import { 
  Lead, 
  Activity, 
  FollowUp, 
  Proposal, 
  Company,
  Contact,
  Opportunity,
  ActiveTab, 
  PipelineStage,
  AICampaignPackage,
  AuthUser,
  ScoreHistoryEntry
} from './types';
import { 
  INITIAL_LEADS, 
  INITIAL_ACTIVITIES, 
  INITIAL_FOLLOWUPS, 
  INITIAL_PROPOSALS,
  INITIAL_COMPANIES,
  INITIAL_CONTACTS,
  normalizeCompanyName,
  normalizePhoneNumber
} from './data/mockData';
import { INITIAL_OPPORTUNITIES } from './data/opportunityData';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { BentoDashboard } from './components/dashboard/BentoDashboard';
import { SalesQueueView } from './components/sales/SalesQueueView';
import { LeadsModule } from './components/leads/LeadsModule';
import { CompaniesModule } from './components/companies/CompaniesModule';
import { ContactsModule } from './components/contacts/ContactsModule';
import { LeadDrawer } from './components/leads/LeadDrawer';
import { PipelineModule } from './components/pipeline/PipelineModule';
import { AIAssistantModule } from './components/ai/AIAssistantModule';
import { ProposalModule } from './components/proposals/ProposalModule';
import { ActivitiesModule } from './components/activities/ActivitiesModule';
import { SettingsModule } from './components/settings/SettingsModule';
import { RevenueAttributionDashboard } from './components/workflow/RevenueAttributionDashboard';
import { OpportunityRadarView } from './components/radar/OpportunityRadarView';
import { SalesPerformanceModule } from './components/analytics/SalesPerformanceModule';
import { ControlledExperimentationModule } from './components/experiments/ControlledExperimentationModule';
import { KnowledgeModule } from './components/knowledge/KnowledgeModule';
import { RevenueForecastingModule } from './components/forecast/RevenueForecastingModule';
import { CustomerRetentionModule } from './components/retention/CustomerRetentionModule';
import { CommercialStrategyModule } from './components/strategy/CommercialStrategyModule';
import { ExecutiveCommandCenterModule } from './components/commandCenter/ExecutiveCommandCenterModule';
import { CommercialPlanningModule } from './components/planning/CommercialPlanningModule';
import { CommercialExecutionModule } from './components/execution/CommercialExecutionModule';
import { PerformanceDashboard } from './components/performance/PerformanceDashboard';
import { ModulePlaceholder } from './components/placeholders/ModulePlaceholder';

import { AuthView } from './components/auth/AuthView';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { LoadingState } from './components/ui/LoadingState';
import { CsvImportModal } from './components/modals/CsvImportModal';
import { NewLeadModal } from './components/modals/NewLeadModal';
import { calculateDeterministicScore, getTemperatureFromScore } from './utils/scoringEngine';

export default function App() {
  // Authentication & Session State
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    const savedUser = localStorage.getItem('boona_auth_user');
    if (savedUser) {
      try { return JSON.parse(savedUser); } catch (e) { /* fallback */ }
    }
    // Default demo user
    return {
      id: 'demo_user_rep_1',
      email: 'salesrep@boonafm.ug',
      name: 'Willis Karugaba',
      role: 'SALES_REP',
      phone: '+256772100200',
      monthlyQuotaUGX: 15000000,
    };
  });

  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  // Check auth session on startup
  useEffect(() => {
    async function checkSession() {
      try {
        const res = await fetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated && data.user) {
            setCurrentUser(data.user);
            localStorage.setItem('boona_auth_user', JSON.stringify(data.user));
          }
        }
      } catch (err) {
        console.warn('[Session probe]', err);
      } finally {
        setIsAuthChecking(false);
      }
    }
    checkSession();
  }, []);

  // Persistent CRM State: Companies & Contacts
  const [companies, setCompanies] = useState<Company[]>(() => {
    const saved = localStorage.getItem('boona_companies');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* fallback */ }
    }
    return INITIAL_COMPANIES;
  });

  const [contacts, setContacts] = useState<Contact[]>(() => {
    const saved = localStorage.getItem('boona_contacts');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* fallback */ }
    }
    return INITIAL_CONTACTS;
  });

  // Persistent CRM State: Leads, Activities, FollowUps, Proposals
  const [leads, setLeads] = useState<Lead[]>(() => {
    const saved = localStorage.getItem('boona_leads');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* fallback */ }
    }
    return INITIAL_LEADS;
  });

  const [activities, setActivities] = useState<Activity[]>(() => {
    const saved = localStorage.getItem('boona_activities');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* fallback */ }
    }
    return INITIAL_ACTIVITIES;
  });

  const [followUps, setFollowUps] = useState<FollowUp[]>(() => {
    const saved = localStorage.getItem('boona_followups');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* fallback */ }
    }
    return INITIAL_FOLLOWUPS;
  });

  const [proposals, setProposals] = useState<Proposal[]>(() => {
    const saved = localStorage.getItem('boona_proposals');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* fallback */ }
    }
    return INITIAL_PROPOSALS;
  });

  const [opportunities, setOpportunities] = useState<Opportunity[]>(() => {
    const saved = localStorage.getItem('boona_opportunities');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { /* fallback */ }
    }
    return INITIAL_OPPORTUNITIES;
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // Modals & Drawer state
  const [selectedLeadForDrawer, setSelectedLeadForDrawer] = useState<Lead | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isNewLeadModalOpen, setIsNewLeadModalOpen] = useState(false);
  const [aiAssistantActiveLead, setAiAssistantActiveLead] = useState<Lead | null>(null);

  // Sync state to localStorage
  useEffect(() => {
    localStorage.setItem('boona_companies', JSON.stringify(companies));
  }, [companies]);

  useEffect(() => {
    localStorage.setItem('boona_contacts', JSON.stringify(contacts));
  }, [contacts]);

  useEffect(() => {
    localStorage.setItem('boona_leads', JSON.stringify(leads));
  }, [leads]);

  useEffect(() => {
    localStorage.setItem('boona_activities', JSON.stringify(activities));
  }, [activities]);

  useEffect(() => {
    localStorage.setItem('boona_followups', JSON.stringify(followUps));
  }, [followUps]);

  useEffect(() => {
    localStorage.setItem('boona_proposals', JSON.stringify(proposals));
  }, [proposals]);

  useEffect(() => {
    localStorage.setItem('boona_opportunities', JSON.stringify(opportunities));
  }, [opportunities]);

  // Auth Handlers
  const handleLoginSuccess = (user: AuthUser, token?: string) => {
    setCurrentUser(user);
    localStorage.setItem('boona_auth_user', JSON.stringify(user));
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setCurrentUser(null);
    localStorage.removeItem('boona_auth_user');
  };

  const handleSwitchDemoRole = async (role: 'SALES_REP' | 'SALES_MANAGER' | 'ADMIN') => {
    try {
      const res = await fetch('/api/auth/demo-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        setCurrentUser(data.user);
        localStorage.setItem('boona_auth_user', JSON.stringify(data.user));
      }
    } catch (e) {
      console.warn('[Demo Switch Error]', e);
    }
  };

  // Company Handlers
  const handleAddCompany = (newCompany: Partial<Company>) => {
    const id = `comp_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
    const fullCompany: Company = {
      id,
      name: newCompany.name || 'New Enterprise',
      normalizedName: normalizeCompanyName(newCompany.name || 'New Enterprise'),
      industry: newCompany.industry || 'Agribusiness',
      website: newCompany.website || null,
      headquarters: newCompany.headquarters || null,
      district: newCompany.district || 'Mbarara',
      region: newCompany.region || 'Western Uganda',
      annualBudgetEstUGX: newCompany.annualBudgetEstUGX || null,
      isArchived: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setCompanies(prev => [fullCompany, ...prev]);
  };

  const handleUpdateCompany = (companyId: string, updates: Partial<Company>) => {
    setCompanies(prev =>
      prev.map(c =>
        c.id === companyId
          ? {
              ...c,
              ...updates,
              normalizedName: updates.name ? normalizeCompanyName(updates.name) : c.normalizedName,
              updatedAt: new Date().toISOString(),
            }
          : c
      )
    );
  };

  const handleArchiveCompany = (companyId: string) => {
    setCompanies(prev =>
      prev.map(c => (c.id === companyId ? { ...c, isArchived: true, updatedAt: new Date().toISOString() } : c))
    );
  };

  // Contact Handlers
  const handleAddContact = (newContact: Partial<Contact>) => {
    const id = `cont_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
    const fullContact: Contact = {
      id,
      companyId: newContact.companyId || null,
      companyName: newContact.companyName || undefined,
      name: newContact.name || 'New Contact',
      jobTitle: newContact.jobTitle || 'Manager',
      phone: newContact.phone || '+256700000000',
      normalizedPhone: normalizePhoneNumber(newContact.phone || '+256700000000'),
      whatsapp: newContact.whatsapp || newContact.phone || '+256700000000',
      email: newContact.email || null,
      decisionRole: newContact.decisionRole || 'DECISION_MAKER',
      preferredLanguage: newContact.preferredLanguage || 'Runyankore-Rukiga',
      notes: newContact.notes,
      isArchived: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setContacts(prev => [fullContact, ...prev]);
  };

  const handleUpdateContact = (contactId: string, updates: Partial<Contact>) => {
    setContacts(prev =>
      prev.map(c =>
        c.id === contactId
          ? {
              ...c,
              ...updates,
              normalizedPhone: updates.phone ? normalizePhoneNumber(updates.phone) : c.normalizedPhone,
              updatedAt: new Date().toISOString(),
            }
          : c
      )
    );
  };

  const handleArchiveContact = (contactId: string) => {
    setContacts(prev =>
      prev.map(c => (c.id === contactId ? { ...c, isArchived: true, updatedAt: new Date().toISOString() } : c))
    );
  };

  // Unique Districts
  const districts = useMemo(() => {
    const set = new Set<string>();
    leads.forEach(l => {
      if (l.district) set.add(l.district);
    });
    companies.forEach(c => {
      if (c.district) set.add(c.district);
    });
    return Array.from(set).sort();
  }, [leads, companies]);

  // Counts
  const hotLeadsCount = leads.filter(l => l.score.totalScore >= 80 || l.temperature === 'HOT').length;
  const urgentFollowUpsCount = followUps.filter(f => f.status === 'PENDING' && f.priority === 'URGENT').length;

  // Lead Handlers
  const handleUpdateLead = (updatedLead: Lead) => {
    setLeads(prev => prev.map(l => l.id === updatedLead.id ? updatedLead : l));
    if (selectedLeadForDrawer?.id === updatedLead.id) {
      setSelectedLeadForDrawer(updatedLead);
    }
  };

  const handleUpdateLeadStage = (leadId: string, newStage: PipelineStage, lossReason?: string) => {
    setLeads(prev => prev.map(l => {
      if (l.id === leadId) {
        return {
          ...l,
          pipelineStage: newStage,
          lossReason: newStage === 'LOST' ? lossReason : undefined,
          updatedAt: new Date().toISOString()
        };
      }
      return l;
    }));
  };

  const handleRecalculateScore = async (leadId: string) => {
    try {
      const res = await fetch(`/api/leads/${leadId}/recalculate`, { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        if (data.lead) {
          handleUpdateLead(data.lead);
          return;
        }
      }
    } catch (e) {
      console.warn('[Recalculate API fallback]', e);
    }

    // Client-side fallback calculation
    const current = leads.find(l => l.id === leadId);
    if (!current) return;

    const newBreakdown = calculateDeterministicScore({
      companyName: current.companyName,
      industry: current.industry,
      location: current.location,
      district: current.district,
      phone: current.phone,
      notes: current.notes,
      website: current.website || undefined,
      contactsCount: current.contacts.length,
      advertisingTrigger: current.advertisingTrigger,
      advertisingObjective: current.advertisingObjective,
    });

    const historyEntry: ScoreHistoryEntry = {
      id: `hist_${current.id}_${Date.now()}`,
      leadId: current.id,
      previousScore: current.score.totalScore,
      newScore: newBreakdown.totalScore,
      breakdown: newBreakdown,
      evidence: newBreakdown.evidence,
      calculatedBy: 'Deterministic Engine',
      calculationSource: 'SYSTEM_ENGINE',
      createdAt: new Date().toISOString(),
    };

    const updated: Lead = {
      ...current,
      score: newBreakdown,
      calculatedScore: newBreakdown.totalScore,
      temperature: getTemperatureFromScore(newBreakdown.totalScore),
      scoreHistory: [...(current.scoreHistory || []), historyEntry],
      updatedAt: new Date().toISOString(),
    };

    handleUpdateLead(updated);
  };

  const handleManualOverrideScore = async (leadId: string, score: number, reason: string) => {
    try {
      const res = await fetch(`/api/leads/${leadId}/manual-override`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ score, reason })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.lead) {
          handleUpdateLead(data.lead);
          return;
        }
      } else {
        const err = await res.json();
        throw new Error(err.error || 'Failed to update score override');
      }
    } catch (e: any) {
      console.warn('[Manual Override API fallback]', e);
      // Fallback local update
      const current = leads.find(l => l.id === leadId);
      if (!current) return;

      const historyEntry: ScoreHistoryEntry = {
        id: `hist_${current.id}_${Date.now()}`,
        leadId: current.id,
        previousScore: current.score.totalScore,
        newScore: score,
        breakdown: { ...current.score, totalScore: score, isManualOverride: true, manualOverrideReason: reason },
        evidence: [...current.score.evidence, `Manual override by ${currentUser?.name}: ${reason}`],
        calculatedBy: currentUser?.name || 'Manager',
        calculationSource: 'MANUAL_OVERRIDE',
        createdAt: new Date().toISOString(),
      };

      const newScore = {
        ...current.score,
        totalScore: score,
        isManualOverride: true,
        manualOverrideReason: reason,
        calculatedAt: new Date().toISOString()
      };

      const updated: Lead = {
        ...current,
        score: newScore,
        manualOverrideScore: score,
        manualOverrideReason: reason,
        temperature: getTemperatureFromScore(score),
        scoreHistory: [...(current.scoreHistory || []), historyEntry],
        updatedAt: new Date().toISOString()
      };

      handleUpdateLead(updated);
    }
  };

  const handleAddLead = (newLead: Partial<Lead>) => {
    const id = `lead_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
    
    // Deterministically score the new lead
    const breakdown = calculateDeterministicScore({
      companyName: newLead.companyName || 'New Enterprise Lead',
      industry: newLead.industry || 'Agribusiness',
      location: newLead.location || `${newLead.district || 'Mbarara'} Town`,
      district: newLead.district || 'Mbarara',
      phone: newLead.phone || '+256700000000',
      notes: newLead.notes,
      website: newLead.website || undefined,
      contactsCount: (newLead.contacts || []).length,
      advertisingTrigger: newLead.advertisingTrigger,
      advertisingObjective: newLead.advertisingObjective,
    });

    const fullLead: Lead = {
      id,
      companyId: newLead.companyId || null,
      companyName: newLead.companyName || 'New Enterprise Lead',
      industry: newLead.industry || 'Agribusiness',
      location: newLead.location || `${newLead.district || 'Mbarara'} Town`,
      district: newLead.district || 'Mbarara',
      region: newLead.region || 'Western Uganda',
      phone: newLead.phone || '+256700000000',
      email: newLead.email || null,
      website: newLead.website || null,
      source: newLead.source || 'MANUAL_IMPORT',
      status: newLead.status || 'NEW',
      pipelineStage: newLead.pipelineStage || 'NEW',
      temperature: getTemperatureFromScore(breakdown.totalScore),
      salesPriority: breakdown.totalScore >= 80 ? 'HIGH' : breakdown.totalScore >= 60 ? 'MEDIUM' : 'LOW',
      score: breakdown,
      calculatedScore: breakdown.totalScore,
      scoreHistory: [{
        id: `hist_${id}_1`,
        leadId: id,
        previousScore: null,
        newScore: breakdown.totalScore,
        breakdown,
        evidence: breakdown.evidence,
        calculatedBy: 'Deterministic Engine',
        calculationSource: 'SYSTEM_ENGINE',
        createdAt: new Date().toISOString(),
      }],
      recommendedNextAction: {
        action: 'PREPARE_PROPOSAL',
        label: 'Send Boona FM Rate Card & Script Pitch',
        urgency: 'HIGH',
        reason: 'New qualified lead requiring immediate commercial introduction.',
      },
      estimatedOpportunityUGX: newLead.estimatedOpportunityUGX || 3500000,
      assignedSalesperson: newLead.assignedSalesperson || currentUser?.name || 'Willis K.',
      advertisingObjective: newLead.advertisingObjective || 'Boona 91.8 FM Radio spot campaign',
      advertisingTrigger: newLead.advertisingTrigger || 'Commercial promotion',
      notes: newLead.notes || 'Created via CRM Lead Desk',
      contacts: newLead.contacts || [],
      isArchived: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setLeads(prev => [fullLead, ...prev]);
  };

  const handleImportLeads = (newLeads: Lead[]) => {
    setLeads(prev => [...newLeads, ...prev]);
  };

  const handleAddActivity = (act: Activity) => {
    setActivities(prev => [act, ...prev]);
  };

  const handleAddFollowUp = (fol: FollowUp) => {
    setFollowUps(prev => [fol, ...prev]);
  };

  const handleCompleteFollowUp = (id: string) => {
    setFollowUps(prev => prev.map(f => f.id === id ? { ...f, status: 'COMPLETED' } : f));
  };

  const handleCreateProposal = (prop: Proposal) => {
    setProposals(prev => [prop, ...prev]);
  };

  const handleUpdateProposalStatus = (id: string, status: any) => {
    setProposals(prev => prev.map(p => p.id === id ? { ...p, status } : p));
  };

  const handleOpenPitchModal = (lead: Lead) => {
    setAiAssistantActiveLead(lead);
    setActiveTab('ai-assistant');
  };

  const handleOpenProposalWithCampaign = (campaign: AICampaignPackage) => {
    setActiveTab('proposals');
  };

  // ----------------------------------------------------
  // Revenue Workflow Integration Handlers
  // ----------------------------------------------------
  const handleExecuteCallWorkflow = async (payload: any) => {
    try {
      const res = await fetch('/api/sales/workflow/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.lead) handleUpdateLead(data.lead);
        if (data.activity) setActivities(prev => [data.activity, ...prev]);
        if (data.followUp) setFollowUps(prev => [data.followUp, ...prev]);
        if (data.opportunity) setOpportunities(prev => [data.opportunity, ...prev]);
        return;
      }
    } catch (e) {
      console.warn('[Call Workflow Server Sync]', e);
    }

    // Client-side fallback
    const targetLead = leads.find(l => l.id === payload.leadId);
    if (!targetLead) return;

    const newActivity: Activity = {
      id: `act_${Date.now()}`,
      leadId: targetLead.id,
      companyId: targetLead.companyId,
      type: 'CALL',
      subject: `Phone Outreach: ${payload.outcome}`,
      description: payload.notes || '',
      outcome: payload.outcome,
      durationMinutes: payload.durationMinutes || 5,
      performedBy: currentUser?.name || 'Willis Karugaba',
      performedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    setActivities(prev => [newActivity, ...prev]);

    if (payload.scheduleFollowUp && payload.nextFollowUpDate) {
      const newFol: FollowUp = {
        id: `fol_${Date.now()}`,
        leadId: targetLead.id,
        companyName: targetLead.companyName,
        title: payload.nextFollowUpTitle || `Follow-up call with ${targetLead.companyName}`,
        dueAt: new Date(payload.nextFollowUpDate).toISOString(),
        priority: 'HIGH',
        status: 'PENDING',
        assignedTo: currentUser?.name || 'Willis Karugaba'
      };
      setFollowUps(prev => [newFol, ...prev]);
    }

    if (payload.convertToOpportunity && payload.opportunityData) {
      const newOpp: Opportunity = {
        id: `opp_${Date.now()}`,
        leadId: targetLead.id,
        companyId: targetLead.companyId,
        companyName: targetLead.companyName,
        contactName: targetLead.contactName,
        contactPhone: targetLead.phone,
        district: targetLead.district,
        title: payload.opportunityData.title || `${targetLead.companyName} - Radio Campaign`,
        productService: payload.opportunityData.productService || 'SPOT_CAMPAIGN',
        amountUGX: payload.opportunityData.amountUGX || targetLead.estimatedOpportunityUGX || 3500000,
        probability: 40,
        weightedValueUGX: Math.round(((payload.opportunityData.amountUGX || 3500000) * 40) / 100),
        stage: 'CONTACTED',
        expectedCloseDate: payload.opportunityData.expectedCloseDate,
        assignedUserId: currentUser?.id,
        assignedSalesperson: currentUser?.name || 'Willis Karugaba',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setOpportunities(prev => [newOpp, ...prev]);
    }
  };

  const handleExecuteWhatsAppWorkflow = async (payload: any) => {
    try {
      const res = await fetch('/api/sales/workflow/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.lead) handleUpdateLead(data.lead);
        if (data.activity) setActivities(prev => [data.activity, ...prev]);
        if (data.followUp) setFollowUps(prev => [data.followUp, ...prev]);
        if (data.opportunity) setOpportunities(prev => [data.opportunity, ...prev]);
        return;
      }
    } catch (e) {
      console.warn('[WhatsApp Workflow Server Sync]', e);
    }

    const targetLead = leads.find(l => l.id === payload.leadId);
    if (!targetLead) return;

    const newActivity: Activity = {
      id: `act_${Date.now()}`,
      leadId: targetLead.id,
      companyId: targetLead.companyId,
      type: 'WHATSAPP',
      subject: `WhatsApp Outreach [${payload.templateType || 'CUSTOM'}]`,
      description: payload.messageContent,
      outcome: 'MESSAGE_SENT',
      performedBy: currentUser?.name || 'Willis Karugaba',
      performedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    setActivities(prev => [newActivity, ...prev]);

    if (payload.scheduleFollowUp && payload.nextFollowUpDate) {
      const newFol: FollowUp = {
        id: `fol_${Date.now()}`,
        leadId: targetLead.id,
        companyName: targetLead.companyName,
        title: `WhatsApp reply check: ${targetLead.companyName}`,
        dueAt: new Date(payload.nextFollowUpDate).toISOString(),
        priority: 'HIGH',
        status: 'PENDING',
        assignedTo: currentUser?.name || 'Willis Karugaba'
      };
      setFollowUps(prev => [newFol, ...prev]);
    }
  };

  const handleExecuteMeetingWorkflow = async (payload: any) => {
    try {
      const res = await fetch('/api/sales/workflow/meeting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.lead) handleUpdateLead(data.lead);
        if (data.activity) setActivities(prev => [data.activity, ...prev]);
        if (data.followUp) setFollowUps(prev => [data.followUp, ...prev]);
        if (data.opportunity) setOpportunities(prev => [data.opportunity, ...prev]);
        return;
      }
    } catch (e) {
      console.warn('[Meeting Workflow Server Sync]', e);
    }

    const targetLead = leads.find(l => l.id === payload.leadId);
    if (!targetLead) return;

    const newActivity: Activity = {
      id: `act_${Date.now()}`,
      leadId: targetLead.id,
      companyId: targetLead.companyId,
      type: 'MEETING',
      subject: `Pitch Meeting: ${payload.meetingTitle || targetLead.companyName}`,
      description: `Summary: ${payload.meetingSummary || ''}\nAgreed Next Steps: ${payload.nextSteps || ''}`,
      outcome: payload.meetingOutcome || 'PROPOSAL_REQUESTED',
      durationMinutes: payload.durationMinutes || 30,
      performedBy: currentUser?.name || 'Willis Karugaba',
      performedAt: payload.meetingDate || new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    setActivities(prev => [newActivity, ...prev]);

    if (payload.scheduleFollowUp && payload.nextFollowUpDate) {
      const newFol: FollowUp = {
        id: `fol_${Date.now()}`,
        leadId: targetLead.id,
        companyName: targetLead.companyName,
        title: `Deliver proposal / follow-up to ${targetLead.companyName}`,
        dueAt: new Date(payload.nextFollowUpDate).toISOString(),
        priority: 'HIGH',
        status: 'PENDING',
        assignedTo: currentUser?.name || 'Willis Karugaba'
      };
      setFollowUps(prev => [newFol, ...prev]);
    }

    if (payload.createOpportunity && payload.opportunityData) {
      const newOpp: Opportunity = {
        id: `opp_${Date.now()}`,
        leadId: targetLead.id,
        companyId: targetLead.companyId,
        companyName: targetLead.companyName,
        contactName: targetLead.contactName,
        contactPhone: targetLead.phone,
        district: targetLead.district,
        title: payload.opportunityData.title || `${targetLead.companyName} Commercial Campaign`,
        productService: payload.opportunityData.productService || 'PROGRAM_SPONSORSHIP',
        amountUGX: payload.opportunityData.amountUGX || 5000000,
        probability: 60,
        weightedValueUGX: Math.round(((payload.opportunityData.amountUGX || 5000000) * 60) / 100),
        stage: 'PROPOSAL_SENT',
        expectedCloseDate: payload.opportunityData.expectedCloseDate,
        assignedUserId: currentUser?.id,
        assignedSalesperson: currentUser?.name || 'Willis Karugaba',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setOpportunities(prev => [newOpp, ...prev]);
    }
  };

  const handleTransitionOpportunityStage = async (oppId: string, newStage: PipelineStage, payload?: any) => {
    try {
      const res = await fetch(`/api/sales/opportunities/${oppId}/stage`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newStage,
          lossReason: payload?.lossReason,
          lossReasonDetails: payload?.lossReasonDetails,
          actualCloseAmountUGX: payload?.actualCloseAmountUGX
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.opportunity) {
          setOpportunities(prev => prev.map(o => o.id === oppId ? data.opportunity : o));
          return;
        }
      }
    } catch (e) {
      console.warn('[Stage transition server fallback]', e);
    }

    // Local fallback
    setOpportunities(prev => prev.map(o => {
      if (o.id === oppId) {
        return {
          ...o,
          stage: newStage,
          isWon: newStage === 'WON',
          isLost: newStage === 'LOST',
          lossReason: payload?.lossReason || o.lossReason,
          amountUGX: payload?.actualCloseAmountUGX || o.amountUGX,
          closedAt: (newStage === 'WON' || newStage === 'LOST') ? new Date().toISOString() : o.closedAt,
          updatedAt: new Date().toISOString()
        };
      }
      return o;
    }));
  };

  const handleCreateOpportunity = async (oppData: any) => {
    try {
      const res = await fetch('/api/sales/opportunities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(oppData)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.opportunity) {
          setOpportunities(prev => [data.opportunity, ...prev]);
          return;
        }
      }
    } catch (e) {
      console.warn('[Create Opp fallback]', e);
    }

    const newOpp: Opportunity = {
      id: `opp_${Date.now()}`,
      ...oppData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    setOpportunities(prev => [newOpp, ...prev]);
  };

  // If loading auth check initially
  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <LoadingState />
      </div>
    );
  }

  // If not signed in, show Auth Screen
  if (!currentUser) {
    return (
      <ErrorBoundary fallbackTitle="Authentication Gateway Error">
        <AuthView onLoginSuccess={handleLoginSuccess} />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary fallbackTitle="Boona Sales AI Core Application Error">
      <div className="flex h-screen w-full bg-slate-100 font-['Plus_Jakarta_Sans',sans-serif] text-slate-900 overflow-hidden select-none">
        {/* Sidebar Navigation */}
        <Sidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          leadCount={leads.length}
          hotLeadsCount={hotLeadsCount}
          urgentFollowUpsCount={urgentFollowUpsCount}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col h-full overflow-hidden">
          {/* Header */}
          <Header
            activeTab={activeTab}
            onOpenImportModal={() => setIsImportModalOpen(true)}
            onOpenNewLeadModal={() => setIsNewLeadModalOpen(true)}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            selectedDistrict={selectedDistrict}
            setSelectedDistrict={setSelectedDistrict}
            districts={districts}
            user={currentUser}
            onLogout={handleLogout}
            onSwitchDemoRole={handleSwitchDemoRole}
            onToggleMobileSidebar={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
          />

          {/* Scrollable Container with Bento Padding */}
          <main className="flex-1 overflow-y-auto p-4 sm:p-5 md:p-6 space-y-5">
            {/* Module Views */}
            {activeTab === 'dashboard' && (
              <BentoDashboard
                leads={leads}
                followUps={followUps}
                onSelectLead={(l) => setSelectedLeadForDrawer(l)}
                onOpenPitchModal={handleOpenPitchModal}
                onNavigateTab={(tab) => setActiveTab(tab)}
              />
            )}

            {activeTab === 'radar' && (
              <OpportunityRadarView
                leads={leads}
                opportunities={opportunities}
                activities={activities}
                followUps={followUps}
                currentUserRole={currentUser.role}
                currentUserId={currentUser.id}
                currentUserName={currentUser.name}
                onSelectLead={(l) => setSelectedLeadForDrawer(l)}
                onOpenPitchModal={handleOpenPitchModal}
                onExecuteCallWorkflow={handleExecuteCallWorkflow}
                onExecuteWhatsAppWorkflow={handleExecuteWhatsAppWorkflow}
                onExecuteMeetingWorkflow={handleExecuteMeetingWorkflow}
                onNavigateTab={(tab) => setActiveTab(tab as any)}
              />
            )}

            {activeTab === 'sales-queue' && (
              <SalesQueueView
                leads={leads}
                opportunities={opportunities}
                activities={activities}
                followUps={followUps}
                currentUserRole={currentUser.role}
                currentUserId={currentUser.id}
                currentUserName={currentUser.name}
                onSelectLead={(l) => setSelectedLeadForDrawer(l)}
                onOpenPitchModal={handleOpenPitchModal}
                onRecalculateScore={handleRecalculateScore}
                onManualOverrideScore={handleManualOverrideScore}
                onExecuteCallWorkflow={handleExecuteCallWorkflow}
                onExecuteWhatsAppWorkflow={handleExecuteWhatsAppWorkflow}
                onExecuteMeetingWorkflow={handleExecuteMeetingWorkflow}
              />
            )}

            {activeTab === 'leads' && (
              <LeadsModule
                leads={leads}
                currentUserRole={currentUser.role}
                onSelectLead={(l) => setSelectedLeadForDrawer(l)}
                onOpenNewLeadModal={() => setIsNewLeadModalOpen(true)}
                onOpenPitchModal={handleOpenPitchModal}
                onRecalculateScore={handleRecalculateScore}
                onManualOverrideScore={handleManualOverrideScore}
                selectedDistrict={selectedDistrict}
                setSelectedDistrict={setSelectedDistrict}
                districts={districts}
              />
            )}

            {activeTab === 'companies' && (
              <CompaniesModule
                companies={companies}
                contacts={contacts}
                leads={leads}
                activities={activities}
                onAddCompany={handleAddCompany}
                onUpdateCompany={handleUpdateCompany}
                onArchiveCompany={handleArchiveCompany}
                onAddContact={handleAddContact}
                onArchiveContact={handleArchiveContact}
                onAddLead={handleAddLead}
                onSelectLead={(l) => {
                  setSelectedLeadForDrawer(l);
                  setActiveTab('leads');
                }}
              />
            )}

            {activeTab === 'contacts' && (
              <ContactsModule
                contacts={contacts}
                companies={companies}
                onAddContact={handleAddContact}
                onUpdateContact={handleUpdateContact}
                onArchiveContact={handleArchiveContact}
              />
            )}

            {activeTab === 'pipeline' && (
              <PipelineModule
                leads={leads}
                opportunities={opportunities}
                currentUserRole={currentUser.role}
                currentUserId={currentUser.id}
                onSelectLead={(l) => setSelectedLeadForDrawer(l)}
                onSelectOpportunity={(opp) => {
                  const matchingLead = leads.find(l => l.id === opp.leadId);
                  if (matchingLead) setSelectedLeadForDrawer(matchingLead);
                }}
                onUpdateLeadStage={handleUpdateLeadStage}
                onTransitionOpportunityStage={handleTransitionOpportunityStage}
                onCreateOpportunity={handleCreateOpportunity}
                onOpenPitchModal={handleOpenPitchModal}
                onOpenNewLeadModal={() => setIsNewLeadModalOpen(true)}
              />
            )}

            {activeTab === 'ai-assistant' && (
              <AIAssistantModule
                leads={leads}
                activeLead={aiAssistantActiveLead || leads[0]}
                onSelectLead={(l) => setAiAssistantActiveLead(l)}
                onOpenProposalWithCampaign={handleOpenProposalWithCampaign}
              />
            )}

            {activeTab === 'proposals' && (
              <ProposalModule
                proposals={proposals}
                leads={leads}
                onCreateProposal={handleCreateProposal}
                onUpdateProposalStatus={handleUpdateProposalStatus}
              />
            )}

            {activeTab === 'activities' && (
              <ActivitiesModule
                activities={activities}
                followUps={followUps}
                leads={leads}
                onAddActivity={handleAddActivity}
                onAddFollowUp={handleAddFollowUp}
                onCompleteFollowUp={handleCompleteFollowUp}
              />
            )}

            {activeTab === 'analytics' && (
              <SalesPerformanceModule
                opportunities={opportunities}
                leads={leads}
                currentUserRole={currentUser.role}
                currentUserId={currentUser.id}
              />
            )}

            {activeTab === 'experiments' && (
              <ControlledExperimentationModule
                userRole={currentUser.role}
                currentUserId={currentUser.id}
                currentUserName={currentUser.name}
              />
            )}

            {activeTab === 'knowledge' && (
              <KnowledgeModule currentUser={currentUser} />
            )}

            {activeTab === 'forecast' && (
              <RevenueForecastingModule currentUser={currentUser} />
            )}

            {activeTab === 'retention' && (
              <CustomerRetentionModule currentUser={currentUser} />
            )}

            {activeTab === 'strategy' && (
              <CommercialStrategyModule currentUser={currentUser} />
            )}

            {(activeTab === 'command-center' || activeTab === 'executive') && (
              <ExecutiveCommandCenterModule
                currentUser={currentUser}
                onNavigateTab={(tab) => setActiveTab(tab as any)}
              />
            )}

            {activeTab === 'planning' && (
              <CommercialPlanningModule
                currentUser={currentUser}
                onNavigateTab={(tab) => setActiveTab(tab as any)}
              />
            )}

            {activeTab === 'execution' && (
              <CommercialExecutionModule
                currentUser={currentUser}
              />
            )}

            {activeTab === 'performance' && (
              <PerformanceDashboard
                userRole={currentUser.role}
                userName={currentUser.name}
                userId={currentUser.id}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsModule />
            )}

          </main>
        </div>

        {/* Lead Detail & 7-Dimension Score Drawer */}
        <LeadDrawer
          lead={selectedLeadForDrawer}
          currentUserRole={currentUser.role}
          currentUserName={currentUser.name}
          onClose={() => setSelectedLeadForDrawer(null)}
          onUpdateLead={handleUpdateLead}
          onRecalculateScore={handleRecalculateScore}
          onManualOverrideScore={handleManualOverrideScore}
          onOpenAIStudio={(l) => {
            setAiAssistantActiveLead(l);
            setActiveTab('ai-assistant');
          }}
          onOpenProposalStudio={(l) => {
            setActiveTab('proposals');
          }}
        />

        {/* CSV Import Modal */}
        <CsvImportModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          onImportLeads={handleImportLeads}
        />

        {/* New Lead Modal */}
        <NewLeadModal
          isOpen={isNewLeadModalOpen}
          onClose={() => setIsNewLeadModalOpen(false)}
          onAddLead={handleAddLead}
        />
      </div>
    </ErrorBoundary>
  );
}
