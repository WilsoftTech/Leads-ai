import { describe, it, expect } from 'vitest';
import { INITIAL_LEADS, INITIAL_ACTIVITIES, INITIAL_FOLLOWUPS, INITIAL_PROPOSALS } from '../src/data/mockData';

describe('Phase 1 Core Data & Shell Foundations', () => {
  it('should load initial Western Uganda foundation demo leads', () => {
    expect(INITIAL_LEADS.length).toBeGreaterThan(0);
    const districts = INITIAL_LEADS.map((l) => l.district);
    expect(districts).toContain('Bushenyi');
  });

  it('should verify lead scores contain all 7 deterministic dimensions', () => {
    const sampleLead = INITIAL_LEADS[0];
    expect(sampleLead.score).toBeDefined();
    expect(sampleLead.score.marketFit).toBeGreaterThanOrEqual(0);
    expect(sampleLead.score.advertisingNeed).toBeGreaterThanOrEqual(0);
    expect(sampleLead.score.westernUgandaRelevance).toBeGreaterThanOrEqual(0);
    expect(sampleLead.score.companyPotential).toBeGreaterThanOrEqual(0);
    expect(sampleLead.score.growthSignals).toBeGreaterThanOrEqual(0);
    expect(sampleLead.score.marketingActivity).toBeGreaterThanOrEqual(0);
    expect(sampleLead.score.contactAvailability).toBeGreaterThanOrEqual(0);
    expect(sampleLead.score.totalScore).toBeGreaterThanOrEqual(0);
  });

  it('should verify initial follow-ups and proposals are structured', () => {
    expect(INITIAL_FOLLOWUPS.length).toBeGreaterThan(0);
    expect(INITIAL_PROPOSALS.length).toBeGreaterThan(0);
  });
});
