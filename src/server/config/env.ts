import dotenv from 'dotenv';
dotenv.config();

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

/**
 * Validates and retrieves the JWT/session cryptographic secret.
 * Throws ConfigurationError if missing or empty.
 * Never falls back to a static predictable secret in production or development.
 */
export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET || process.env.JWT_SECRET;
  if (!secret || secret.trim() === '') {
    throw new ConfigurationError(
      'AUTH_SECRET is required for authentication session security. Please set the AUTH_SECRET environment variable.'
    );
  }
  return secret.trim();
}

/**
 * Checks if demo authentication is explicitly enabled via environment variable.
 * Default is strictly FALSE unless ENABLE_DEMO_AUTH is explicitly set to 'true'.
 */
export function isDemoAuthEnabled(): boolean {
  return process.env.ENABLE_DEMO_AUTH === 'true';
}

/**
 * Validates and retrieves the PostgreSQL database URL.
 * In production, throws ConfigurationError if missing or empty.
 */
export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url || url.trim() === '') {
    throw new ConfigurationError(
      'DATABASE_URL is required in production mode. Please provide a valid PostgreSQL connection string.'
    );
  }
  return url.trim();
}

/**
 * Validates critical environment configuration at server startup.
 * In production mode, both AUTH_SECRET and DATABASE_URL are mandatory.
 */
export function validateEnvironment(): void {
  if (process.env.NODE_ENV === 'production') {
    getAuthSecret();
    getDatabaseUrl();
  }
}
