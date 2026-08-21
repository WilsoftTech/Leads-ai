import { describe, it, expect } from 'vitest';
import { prisma } from '../src/server/db/client';

describe('Phase 1 Database Client & Schema Models', () => {
  it('should initialize the Prisma Client singleton instance', () => {
    expect(prisma).toBeDefined();
    expect(typeof prisma.user.findMany).toBe('function');
    expect(typeof prisma.company.findMany).toBe('function');
    expect(typeof prisma.contact.findMany).toBe('function');
    expect(typeof prisma.lead.findMany).toBe('function');
    expect(typeof prisma.auditLog.create).toBe('function');
  });

  it('should verify schema entity delegates are properly attached', () => {
    expect(prisma.opportunity).toBeDefined();
    expect(prisma.campaign).toBeDefined();
    expect(prisma.activity).toBeDefined();
    expect(prisma.followUp).toBeDefined();
    expect(prisma.proposal).toBeDefined();
    expect(prisma.leadScore).toBeDefined();
    expect(prisma.leadResearch).toBeDefined();
  });
});
