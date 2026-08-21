import { PrismaClient } from '@prisma/client';

// Global declaration to prevent multiple instances during HMR / dev reload
declare global {
  // eslint-disable-next-line no-var
  var prismaGlobal: PrismaClient | undefined;
}

const createPrismaClient = (): PrismaClient => {
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
};

export const prisma: PrismaClient = globalThis.prismaGlobal ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalThis.prismaGlobal = prisma;
}

export class DatabaseUnavailableError extends Error {
  public readonly code = 'POSTGRESQL_UNAVAILABLE';
  constructor(message: string, public readonly originalError?: unknown) {
    super(message);
    this.name = 'DatabaseUnavailableError';
  }
}

export interface DatabaseConnectionStatus {
  connected: boolean;
  latencyMs: number;
  error?: string;
}

/**
 * Verifies live PostgreSQL database connectivity.
 */
export async function verifyDatabaseConnection(): Promise<DatabaseConnectionStatus> {
  if (!process.env.DATABASE_URL || !process.env.DATABASE_URL.trim()) {
    return {
      connected: false,
      latencyMs: 0,
      error: 'DATABASE_URL environment variable is not configured or is empty.',
    };
  }
  const startTime = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const latencyMs = Date.now() - startTime;
    return { connected: true, latencyMs };
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    return { connected: false, latencyMs: 0, error: errorMessage };
  }
}

/**
 * Enforces that PostgreSQL is reachable when running in production mode.
 * Throws DatabaseUnavailableError to fail clearly if PostgreSQL is unreachable.
 */
export async function assertDatabaseConnectionInProduction(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    const check = await verifyDatabaseConnection();
    if (!check.connected) {
      const errorMsg =
        `[CRITICAL FATAL] Production PostgreSQL database is unavailable!\n` +
        `Details: ${check.error}\n` +
        `In production mode (NODE_ENV=production), an active PostgreSQL database is mandatory. ` +
        `Server boot aborted to prevent silent data loss or unpersisted fallback.`;
      console.error(errorMsg);
      throw new DatabaseUnavailableError(errorMsg, check.error);
    }
  }
}

/**
 * Service-level guard: In production mode, database errors MUST throw DatabaseUnavailableError
 * to fail clearly instead of silently falling back to ephemeral in-memory storage.
 */
export function handleServiceDbError(error: unknown, contextDescription: string): void {
  if (process.env.NODE_ENV === 'production') {
    const errorMsg = error instanceof Error ? error.message : String(error);
    throw new DatabaseUnavailableError(
      `PostgreSQL operation failed in production mode (${contextDescription}): ${errorMsg}`,
      error
    );
  }
}

export default prisma;
