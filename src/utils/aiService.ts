import { Lead, AILeadResearch, AIOpportunity, AICampaignPackage, AIPitchDraft } from '../types';

export async function runAILeadResearch(lead: Lead): Promise<AILeadResearch> {
  // Simulate network / AI processing latency
  await new Promise(resolve => setTimeout(resolve, 600));

  const isKampala = lead.district.toLowerCase().includes('kampala');
  const isAgri = lead.industry.toLowerCase().includes('agri') || lead.industry.toLowerCase().includes('farm');
  const isEdu = lead.industry.toLowerCase().includes('edu') || lead.industry.toLowerCase().includes('school');
  const isHealth = lead.industry.toLowerCase().includes('health') || lead.industry.toLowerCase().includes('hospital');
  const isTelecom = lead.industry.toLowerCase().includes('telecom') || lead.industry.toLowerCase().includes('bank');

  let summary = `${lead.companyName} is an active enterprise operating in the ${lead.industry} vertical, primarily serving customers across ${lead.location} and the broader ${lead.district} commercial zone.`;
  if (isKampala) {
    summary = `${lead.companyName} is a major national corporate enterprise headquartered in Kampala with strategic distribution and regional branch networks targeting retail consumers across Western Uganda.`;
  } else if (isAgri) {
    summary = `${lead.companyName} is a prominent agricultural processor and aggregator in ${lead.district}, connecting regional farmers with wholesale markets and processing facilities.`;
  }

  return {
    businessSummary: summary,
    primaryOfferings: [
      `${lead.industry} Core Products & Services`,
      `Regional Wholesale & Retail Distribution`,
      `Customer Support & Regional Outlets in ${lead.district}`
    ],
    targetAudience: isAgri 
      ? 'Tea, coffee, and banana smallholder farmers, cooperative managers, and rural households in Western Uganda.'
      : isEdu
      ? 'Parents, secondary school leavers, and vocational trainees across Kigezi and Ankole sub-regions.'
      : 'Mass market radio listeners, local business owners, SACCO members, and household shoppers.',
    westernUgandaFootprint: {
      hasPhysicalPresence: !isKampala,
      regionalLocations: [lead.district, 'Mbarara', 'Bushenyi', 'Rukungiri', 'Ntungamo'],
      marketStrategy: isKampala 
        ? 'Utilizing Boona FM broadcast coverage as a regional distribution bridge to drive sales into regional depots and retail stockists.'
        : 'Direct commercial store and branch footprint in town trading centres.'
    },
    competitivePosition: 'Established regional player with strong growth ambitions and active marketing interest.',
    estimatedRevenueTier: isKampala || isTelecom ? 'ENTERPRISE' : 'MID_MARKET',
    confidenceScore: 0.92,
    generatedAt: new Date().toISOString(),
    provider: 'Boona AI Engine (Claude 3.5 Sonnet / Heuristic Adapter)'
  };
}

export async function runAIOpportunityDetection(lead: Lead): Promise<AIOpportunity> {
  await new Promise(resolve => setTimeout(resolve, 500));

  const isAgri = lead.industry.toLowerCase().includes('agri');
  const isEdu = lead.industry.toLowerCase().includes('edu');

  return {
    seasonalTriggers: [
      {
        title: isAgri ? 'Regional Harvest & Produce Mobilization Window' : isEdu ? 'Upcoming Academic Term Intake Drive' : 'Q3 Regional Consumer Trade Cycle',
        timingWindow: 'Immediate (Next 2-6 Weeks)',
        relevanceExplanation: `Peak radio listenership hours coincide with morning trade commutes and evening family discussions across ${lead.district}.`
      },
      {
        title: 'End of Month Salary & SACCO Savings Cycle',
        timingWindow: 'Monthly Recurring (25th - 5th)',
        relevanceExplanation: 'Heightened disposable income and purchasing decisions among civil servants and commercial farmers.'
      }
    ],
    commercialTriggers: [
      {
        event: 'Regional Product Awareness & Outlet Promotion',
        urgencyLevel: 'HIGH',
        suggestedHook: `Highlighting ${lead.companyName}'s reliability and direct access for Western Uganda customers.`
      },
      {
        event: 'Competitive Brand Dominance on Boona FM Airwaves',
        urgencyLevel: 'MEDIUM',
        suggestedHook: 'Lock in prime morning and drive-time sponsorship before competitors secure the slots.'
      }
    ],
    recommendedBroadcastObjective: isEdu ? 'DIRECT_RESPONSE_SALES' : 'BRAND_AWARENESS'
  };
}

export async function runAICampaignRecommendation(lead: Lead): Promise<AICampaignPackage> {
  await new Promise(resolve => setTimeout(resolve, 600));

  const isHighBudget = lead.estimatedOpportunityUGX > 8000000;
  const isAgri = lead.industry.toLowerCase().includes('agri');

  if (isHighBudget) {
    return {
      campaignName: `${lead.companyName} Western Uganda Regional Dominance Flight`,
      packageTier: 'PRIME_DOMINANCE',
      estimatedBudgetUGX: lead.estimatedOpportunityUGX || 12000000,
      durationWeeks: 4,
      dailyRecordedSpots: 4,
      dailyLiveMentions: 2,
      programSponsorships: [
        'Boona Morning Express (06:00 - 09:00 AM)',
        'Western Evening Drive & News Bulletin (05:00 - 07:30 PM)',
        isAgri ? 'Boona Agribusiness & Farming Hour' : 'Sports & Entertainment Beat'
      ],
      specialFeatures: [
        'Weekly Station Presenter Live Studio Endorsement',
        'Top of the Hour Time Check Sponsor Mention',
        'Social Media Audio Streaming Banner Placement'
      ],
      dayparts: [
        { daypart: 'Morning Drive (06:30 - 08:30)', justification: 'Maximum reach as rural families and traders start their workday.' },
        { daypart: 'Evening Drive (17:30 - 19:30)', justification: 'Family gathering time when household purchase choices are discussed.' }
      ],
      valuePropositionPitch: 'Delivers 96 high-impact audio impressions per month across 12+ districts with guaranteed prime-time exclusivity.'
    };
  }

  return {
    campaignName: `${lead.companyName} High-Impact Growth Campaign`,
    packageTier: 'GROWTH_BLITZ',
    estimatedBudgetUGX: lead.estimatedOpportunityUGX || 4500000,
    durationWeeks: 3,
    dailyRecordedSpots: 3,
    dailyLiveMentions: 1,
    programSponsorships: [
      'Boona Morning Express Bulletin',
      'Mid-Morning Community Voice'
    ],
    specialFeatures: [
      'Runyankore-Rukiga Custom Script Production Included',
      'Weekend Midday Presenter Live Mention'
    ],
    dayparts: [
      { daypart: 'Morning Drive', justification: 'Early commuter & market day listening' },
      { daypart: 'Mid-Morning', justification: 'Active retail shop and market stall radio sets' }
    ],
    valuePropositionPitch: 'Cost-effective high-frequency campaign generating immediate customer phone calls and store visits.'
  };
}

export async function runAIPitchGenerator(
  lead: Lead,
  channel: 'WHATSAPP' | 'EMAIL' | 'CALL_SCRIPT',
  tone: 'LOCAL_WESTERN_UGANDA_FRIENDLY' | 'PROFESSIONAL_EXECUTIVE'
): Promise<AIPitchDraft> {
  await new Promise(resolve => setTimeout(resolve, 500));

  const contactName = lead.contacts[0]?.name || 'Sir/Madam';
  const isKampala = lead.district.toLowerCase().includes('kampala');

  if (channel === 'WHATSAPP') {
    const draft = tone === 'LOCAL_WESTERN_UGANDA_FRIENDLY'
      ? `Agandi ${contactName}! This is ${lead.assignedSalesperson || 'the Commercial Team'} from Boona FM (broadcasting across Mbarara, Bushenyi, Rukungiri, Kabale & Western Uganda).\n\nWe've been tracking ${lead.companyName}'s great work in ${lead.industry}. As the harvest and market season peaks, our listeners across Ankole and Kigezi are actively looking for trusted providers like you.\n\nWe put together a custom 3-week radio spotlight package on Boona Morning Express tailored to drive direct customer inquiries to your team.\n\nCould I share a 1-page rate card & concept with you here on WhatsApp today? Mugambeki!`
      : `Hello ${contactName}, hope you are having a productive week.\n\nI am reaching out from Boona FM Commercial Sales. ${isKampala ? 'We partner with leading Kampala enterprises to ensure their commercial campaigns achieve authentic penetration across Western Uganda households and retail stockists.' : `We work closely with leading ${lead.industry} businesses across Western Uganda to drive proven consumer awareness.`}\n\nWe have prepared a targeted broadcast schedule tailored to ${lead.companyName}'s target audience in ${lead.district}.\n\nWhen would be a convenient 5-minute window this week to share our proposed schedule?`;

    return {
      channel: 'WHATSAPP',
      subjectOrHeadline: `Boona FM Western Uganda Campaign Spotlight for ${lead.companyName}`,
      outreachDraft: draft,
      openingHook: 'Agandi! Reaching out with a targeted Western Uganda broadcast opportunity for your brand.',
      keyTalkingPoints: [
        'Boona FM commands deep listener trust across 15+ Western districts.',
        'Custom Runyankore-Rukiga & English ad production included at no extra charge.',
        'Proven ROI for driving phone inquiries and retail foot traffic.'
      ],
      anticipatedObjections: [
        {
          objection: 'Radio is too expensive / We have limited budget.',
          counterPitch: 'Our flexible packages start from standard daily spot packages with custom volume discounts, ensuring you only pay for prime listener windows.'
        },
        {
          objection: 'We rely mostly on social media / digital marketing.',
          counterPitch: 'In Western Uganda, radio remains the #1 trusted daily media channel for farmers, SACCO members, and families who listen while farming and trading.'
        }
      ],
      nextStepCallToAction: 'Secure verbal approval to send 1-page PDF proposal via WhatsApp.'
    };
  }

  if (channel === 'CALL_SCRIPT') {
    return {
      channel: 'CALL_SCRIPT',
      subjectOrHeadline: `Cold Call Script: Pitching ${lead.companyName} on Boona FM`,
      outreachDraft: `[Opening - First 10 seconds]\n"Good morning ${contactName}, my name is ${lead.assignedSalesperson || 'Willis'} from Boona FM Commercial Services. I am calling specifically regarding ${lead.companyName}'s market reach across Western Uganda.\n\n[Hook & Value Proposition]\nWe are currently scheduling our Q3 broadcast sponsors for the Boona Morning Express and Agribusiness Hour, reaching over 400,000 daily listeners across Mbarara, Bushenyi, Rukungiri, and Kasese. We noticed your expansion in ${lead.industry} and designed a high-impact campaign that puts your brand directly in front of buyers every morning.\n\n[Discovery Question]\nHow is your current customer demand in the Western region, and are you running any campaigns for the upcoming season?\n\n[Call to Action]\nI would like to drop a brief 1-page proposal and audio demo to your WhatsApp or email for your review today."`,
      openingHook: 'Clear, confident, business-oriented greeting identifying Boona FM and regional value.',
      keyTalkingPoints: [
        'Regional listener loyalty across 15 Western districts.',
        'Live presenter endorsements build unmatched interpersonal trust.',
        'Flexible flight schedules tailored to seasonal cash-flow cycles.'
      ],
      anticipatedObjections: [
        {
          objection: 'Send an email and we will review later.',
          counterPitch: 'Understood! I will send the summary immediately to your email and follow up with a quick 2-minute call on Thursday to answer any specific rate questions.'
        }
      ],
      nextStepCallToAction: 'Book a 10-minute discovery call or dispatch formal quotation.'
    };
  }

  return {
    channel: 'EMAIL',
    subjectOrHeadline: `Proposal: Boona FM Broadcast Advertising Partnership - ${lead.companyName}`,
    outreachDraft: `Dear ${contactName},\n\nI hope this email finds you well.\n\nOn behalf of Boona FM, the authoritative commercial radio broadcaster across Western Uganda, I am writing to propose a high-impact advertising partnership designed to accelerate ${lead.companyName}'s brand reach and retail distribution throughout the region.\n\nWith extensive listenership across Mbarara, Bushenyi, Rukungiri, Ntungamo, Kabale, Fort Portal, and Kasese, Boona FM provides unmatched audio access to commercial traders, agribusiness leaders, institutions, and household consumers.\n\nWe have outlined a tailored campaign proposal featuring:\n- Prime 30-Second Recorded Commercials during Morning and Evening peak drive times.\n- Live Presenter Mentions (LPMs) by Boona's most trusted on-air personalities.\n- Strategic program co-sponsorships.\n\nPlease find our rate schedule attached for your consideration. I would welcome the opportunity to connect for a brief 10-minute discussion this week.\n\nWarm regards,\n\n${lead.assignedSalesperson || 'Commercial Director'}\nBoona FM Commercial Sales Team\nWestern Uganda`,
    openingHook: 'Professional corporate proposal highlighting high regional reach and audio credibility.',
    keyTalkingPoints: [
      'Dominant market presence across Western Uganda and Albertine basin.',
      'Comprehensive packages covering recorded spots and live host mentions.',
      'Transparent broadcast compliance logs provided with every flight.'
    ],
    anticipatedObjections: [
      {
        objection: 'Need management or committee approval.',
        counterPitch: 'Our proposal includes a complete breakdown of audience reach, spot frequencies, and VAT details to make board review seamless.'
      }
    ],
    nextStepCallToAction: 'Follow up within 48 hours to confirm receipt and schedule meeting.'
  };
}
