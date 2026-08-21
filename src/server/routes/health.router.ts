import { Router, Request, Response } from 'express';
import { verifyDatabaseConnection } from '../db/client';

export const healthRouter = Router();

healthRouter.get('/health', async (req: Request, res: Response) => {
  const isProduction = process.env.NODE_ENV === 'production';
  const dbCheck = await verifyDatabaseConnection();

  // In production, if PostgreSQL is unavailable, fail clearly with 503 Service Unavailable
  if (isProduction && !dbCheck.connected) {
    res.status(503).json({
      status: 'unhealthy',
      error: 'PostgreSQL Unavailable in Production',
      message: 'PostgreSQL database connection failed. In production mode, database connectivity is mandatory.',
      timestamp: new Date().toISOString(),
      service: 'Boona Sales AI Core Engine',
      environment: 'production',
      database: {
        provider: 'postgresql',
        status: 'unavailable',
        error: dbCheck.error,
      },
    });
    return;
  }

  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'Boona Sales AI Core Engine',
    version: '1.0.0',
    phase: 'Phase 2 - Companies, Contacts & Leads Core CRM',
    environment: process.env.NODE_ENV || 'development',
    database: {
      provider: 'postgresql',
      status: dbCheck.connected ? 'connected' : 'fallback_mode',
      latencyMs: dbCheck.latencyMs,
      ...(dbCheck.error && !isProduction ? { devFallbackReason: dbCheck.error } : {}),
    },
    uptimeSeconds: Math.floor(process.uptime()),
    features: {
      auth: 'JWT & HTTP-Only Session Cookie',
      prismaOrm: 'Active (v6.19.3)',
      rbac: 'Sales Rep / Sales Manager / Admin',
    },
  });
});
