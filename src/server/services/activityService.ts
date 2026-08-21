import { prisma, handleServiceDbError } from '../db/client';
import { Activity, ActivityType, FollowUp, UnifiedTimelineEvent } from '../../types';
import { INITIAL_ACTIVITIES, INITIAL_FOLLOWUPS, INITIAL_LEADS } from '../../data/mockData';
import { getInMemoryOpportunities } from './opportunityService';

// In-memory store fallback
export let inMemoryActivities: Activity[] = JSON.parse(JSON.stringify(INITIAL_ACTIVITIES));
export let inMemoryFollowUps: FollowUp[] = JSON.parse(JSON.stringify(INITIAL_FOLLOWUPS));

export interface GetActivitiesParams {
  leadId?: string;
  companyId?: string;
  opportunityId?: string;
  userId?: string;
  type?: string;
  page?: number;
  limit?: number;
}

export interface CreateActivityInput {
  leadId?: string | null;
  companyId?: string | null;
  opportunityId?: string | null;
  type: ActivityType;
  subject: string;
  description: string;
  outcome?: string | null;
  performedBy: string;
  performedAt?: string;
  metadata?: Record<string, any>;
}

export function resetInMemoryActivities(data?: Activity[]): void {
  inMemoryActivities = data ? JSON.parse(JSON.stringify(data)) : JSON.parse(JSON.stringify(INITIAL_ACTIVITIES));
}

export function resetInMemoryFollowUps(data?: FollowUp[]): void {
  inMemoryFollowUps = data ? JSON.parse(JSON.stringify(data)) : JSON.parse(JSON.stringify(INITIAL_FOLLOWUPS));
}

export function getInMemoryActivities(): Activity[] {
  return inMemoryActivities;
}

/**
 * Get activity timeline with filtering
 */
export async function getActivities(params: GetActivitiesParams = {}): Promise<{
  activities: Activity[];
  total: number;
  page: number;
  limit: number;
}> {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 30));
  const leadId = params.leadId;
  const companyId = params.companyId;
  const opportunityId = params.opportunityId;
  const userId = params.userId;
  const type = params.type && params.type !== 'ALL' ? params.type : undefined;

  // Try Prisma
  try {
    const whereClause: any = {
      ...(leadId ? { leadId } : {}),
      ...(companyId ? { lead: { companyId } } : {}),
      ...(opportunityId ? { opportunityId } : {}),
      ...(userId ? { userId } : {}),
      ...(type ? { type } : {}),
    };

    const [total, dbActivities] = await Promise.all([
      prisma.activity.count({ where: whereClause }),
      prisma.activity.findMany({
        where: whereClause,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { performedAt: 'desc' },
        include: {
          user: { select: { id: true, name: true } },
          lead: { select: { id: true, companyName: true, companyId: true } },
        },
      }),
    ]);

    const formatted: Activity[] = dbActivities.map((a) => ({
      id: a.id,
      leadId: a.leadId,
      companyId: a.lead?.companyId || null,
      opportunityId: a.opportunityId,
      type: a.type as ActivityType,
      subject: a.subject,
      description: a.description || '',
      outcome: a.outcome,
      performedBy: a.user?.name || 'Willis K.',
      userId: a.userId,
      performedAt: a.performedAt.toISOString(),
      createdAt: a.createdAt.toISOString(),
    }));

    return {
      activities: formatted,
      total,
      page,
      limit,
    };
  } catch (error) {
    handleServiceDbError(error, 'fetching activities');
    // In-memory fallback in non-production
  }

  // Filter in-memory
  let result = inMemoryActivities.filter((a) => {
    if (leadId && a.leadId !== leadId) return false;
    if (companyId && a.companyId !== companyId) return false;
    if (opportunityId && a.opportunityId !== opportunityId) return false;
    if (userId && a.userId !== userId) return false;
    if (type && a.type !== type) return false;
    return true;
  });

  result.sort((a, b) => new Date(b.performedAt).getTime() - new Date(a.performedAt).getTime());
  const total = result.length;
  const paged = result.slice((page - 1) * limit, page * limit);

  return {
    activities: paged,
    total,
    page,
    limit,
  };
}

/**
 * Create a new Activity log entry with outcome tracking
 */
export async function createActivity(input: CreateActivityInput, userId?: string): Promise<Activity> {
  const performedAt = input.performedAt || new Date().toISOString();
  const now = new Date().toISOString();

  // Try Prisma
  try {
    const dbActivity = await prisma.activity.create({
      data: {
        leadId: input.leadId || null,
        opportunityId: input.opportunityId || null,
        userId: userId || 'demo_user_rep_1',
        type: input.type as any,
        subject: input.subject.trim(),
        description: input.description?.trim() || null,
        outcome: input.outcome?.trim() || null,
        performedAt: new Date(performedAt),
      },
      include: {
        user: { select: { id: true, name: true } },
      },
    });

    // If communication activity, update lastContactedAt on lead
    if (input.leadId && ['PHONE_CALL', 'WHATSAPP_MESSAGE', 'IN_PERSON_MEETING', 'EMAIL', 'STATION_VISIT'].includes(input.type)) {
      try {
        await prisma.lead.update({
          where: { id: input.leadId },
          data: { lastContactedAt: new Date(performedAt) },
        });
      } catch {
        // ignore
      }
    }

    const created: Activity = {
      id: dbActivity.id,
      leadId: dbActivity.leadId,
      companyId: input.companyId || null,
      opportunityId: dbActivity.opportunityId,
      type: dbActivity.type as ActivityType,
      subject: dbActivity.subject,
      description: dbActivity.description || '',
      outcome: dbActivity.outcome,
      performedBy: dbActivity.user?.name || input.performedBy || 'Willis K.',
      userId: dbActivity.userId,
      performedAt: dbActivity.performedAt.toISOString(),
      createdAt: dbActivity.createdAt.toISOString(),
    };

    inMemoryActivities.unshift(created);
    return created;
  } catch (error) {
    handleServiceDbError(error, 'creating activity');
    // In-memory fallback in non-production
  }

  const newActivity: Activity = {
    id: `act_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    leadId: input.leadId || null,
    companyId: input.companyId || null,
    opportunityId: input.opportunityId || null,
    type: input.type,
    subject: input.subject.trim(),
    description: input.description?.trim() || '',
    outcome: input.outcome?.trim() || null,
    performedBy: input.performedBy || 'Willis K.',
    userId: userId || 'demo_user_rep_1',
    performedAt,
    createdAt: now,
  };

  inMemoryActivities.unshift(newActivity);
  return newActivity;
}

/**
 * Synthesizes a unified, chronological timeline combining:
 * 1. System Events (deterministic score runs, automated priority calculations)
 * 2. Human Outreach Actions (calls, WhatsApp, visits, meetings)
 * 3. Commercial Milestones (opportunity created, stage transitions, won/lost)
 */
export async function getUnifiedLeadTimeline(leadId: string): Promise<UnifiedTimelineEvent[]> {
  const events: UnifiedTimelineEvent[] = [];

  // 1. Fetch Human Activities
  const { activities } = await getActivities({ leadId, limit: 100 });
  activities.forEach((act) => {
    events.push({
      id: `timeline_act_${act.id}`,
      leadId,
      companyId: act.companyId,
      opportunityId: act.opportunityId,
      category: 'HUMAN_ACTION',
      type: act.type,
      title: act.subject,
      description: act.description,
      performedBy: act.performedBy,
      outcome: act.outcome || undefined,
      timestamp: act.performedAt,
    });
  });

  // 2. Fetch Commercial Opportunities & Milestones
  const opps = getInMemoryOpportunities().filter((o) => o.leadId === leadId);
  opps.forEach((opp) => {
    // Creation event
    events.push({
      id: `timeline_opp_created_${opp.id}`,
      leadId,
      companyId: opp.companyId,
      opportunityId: opp.id,
      category: 'COMMERCIAL_EVENT',
      type: 'OPPORTUNITY_CREATED',
      title: `Commercial Opportunity Created: ${opp.title}`,
      description: `Deal initialized at ${opp.stage} with expected value UGX ${opp.amountUGX.toLocaleString()} (${opp.probability}% win probability).`,
      performedBy: opp.assignedSalesperson,
      newValue: opp.amountUGX,
      timestamp: opp.createdAt,
    });

    // Won / Lost Milestone
    if (opp.stage === 'WON' || opp.isWon) {
      events.push({
        id: `timeline_opp_won_${opp.id}`,
        leadId,
        companyId: opp.companyId,
        opportunityId: opp.id,
        category: 'COMMERCIAL_EVENT',
        type: 'DEAL_WON',
        title: `🏆 Closed Won Contract: UGX ${opp.amountUGX.toLocaleString()}`,
        description: `Contract closed won by ${opp.assignedSalesperson}. Ready for broadcast scheduling & production handoff.`,
        performedBy: opp.assignedSalesperson,
        newValue: opp.amountUGX,
        timestamp: opp.actualCloseDate || opp.closedAt || opp.updatedAt,
      });
    } else if (opp.stage === 'LOST' || opp.isLost) {
      events.push({
        id: `timeline_opp_lost_${opp.id}`,
        leadId,
        companyId: opp.companyId,
        opportunityId: opp.id,
        category: 'COMMERCIAL_EVENT',
        type: 'DEAL_LOST',
        title: `Closed Lost Deal: ${opp.title}`,
        description: `Marked lost. Reason: ${opp.lossReason || 'Budget'}. Notes: ${opp.lossNotes || 'None'}`,
        performedBy: opp.assignedSalesperson,
        outcome: opp.lossReason || 'LOST',
        timestamp: opp.actualCloseDate || opp.closedAt || opp.updatedAt,
      });
    }
  });

  // 3. Score History & System Events
  const targetLead = INITIAL_LEADS.find((l) => l.id === leadId);
  if (targetLead) {
    if (targetLead.scoreHistory && targetLead.scoreHistory.length > 0) {
      targetLead.scoreHistory.forEach((hist) => {
        const isOverride = hist.calculationSource === 'MANUAL_OVERRIDE';
        events.push({
          id: `timeline_score_${hist.id}`,
          leadId,
          companyId: targetLead.companyId,
          category: isOverride ? 'HUMAN_ACTION' : 'SYSTEM_EVENT',
          type: isOverride ? 'SCORE_MANUAL_OVERRIDE' : 'QUALIFICATION_SCORED',
          title: isOverride 
            ? `Manual Score Override to ${hist.newScore}/100` 
            : `Deterministic Qualification Score: ${hist.newScore}/100`,
          description: isOverride 
            ? `Override by ${hist.calculatedBy}. Evidence: ${hist.evidence.join('; ')}`
            : `7-Dimension qualification engine evaluated lead with ${targetLead.temperature} priority.`,
          performedBy: hist.calculatedBy,
          previousValue: hist.previousScore,
          newValue: hist.newScore,
          timestamp: hist.createdAt,
        });
      });
    } else {
      // Base creation event
      events.push({
        id: `timeline_lead_created_${targetLead.id}`,
        leadId,
        companyId: targetLead.companyId,
        category: 'SYSTEM_EVENT',
        type: 'LEAD_DISCOVERED',
        title: `Lead Qualified: ${targetLead.companyName}`,
        description: `Lead ingested from ${targetLead.source} with score ${targetLead.score?.totalScore || 70}/100.`,
        performedBy: 'Deterministic Engine',
        timestamp: targetLead.createdAt,
      });
    }
  }

  // Sort descending by timestamp
  return events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

