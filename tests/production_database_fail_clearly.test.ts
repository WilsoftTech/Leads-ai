import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import {
  validateEnvironment,
  getDatabaseUrl,
  getAuthSecret,
  ConfigurationError,
} from '../src/server/config/env';
import {
  assertDatabaseConnectionInProduction,
  verifyDatabaseConnection,
  handleServiceDbError,
  DatabaseUnavailableError,
} from '../src/server/db/client';

describe('Production PostgreSQL Unavailable — FAIL CLEARLY Specification', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalAuthSecret = process.env.AUTH_SECRET;

  const app = createExpressApp();

  beforeEach(() => {
    process.env.AUTH_SECRET = 'valid_test_auth_secret_key_2026';
    delete process.env.DATABASE_URL;
    process.env.NODE_ENV = 'development';
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    process.env.DATABASE_URL = originalDatabaseUrl;
    process.env.AUTH_SECRET = originalAuthSecret;
  });

  // =========================================================================
  // 1. Environment Startup Validation: DATABASE_URL is Mandatory in Production
  // =========================================================================
  describe('1. Startup Environment Validation in Production', () => {
    it('should throw ConfigurationError if DATABASE_URL is missing in production mode', () => {
      process.env.NODE_ENV = 'production';
      delete process.env.DATABASE_URL;

      expect(() => getDatabaseUrl()).toThrow(ConfigurationError);
      expect(() => getDatabaseUrl()).toThrow(/DATABASE_URL is required in production mode/);
      expect(() => validateEnvironment()).toThrow(ConfigurationError);
    });

    it('should throw ConfigurationError if DATABASE_URL is an empty string in production mode', () => {
      process.env.NODE_ENV = 'production';
      process.env.DATABASE_URL = '   ';

      expect(() => getDatabaseUrl()).toThrow(ConfigurationError);
      expect(() => validateEnvironment()).toThrow(ConfigurationError);
    });

    it('should pass environment validation in production when both AUTH_SECRET and DATABASE_URL are set', () => {
      process.env.NODE_ENV = 'production';
      process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/boona_db?schema=public';

      expect(() => validateEnvironment()).not.toThrow();
      expect(getDatabaseUrl()).toBe('postgresql://user:pass@localhost:5432/boona_db?schema=public');
    });

    it('should not enforce mandatory DATABASE_URL during development environment validation', () => {
      process.env.NODE_ENV = 'development';
      delete process.env.DATABASE_URL;

      expect(() => validateEnvironment()).not.toThrow();
    });
  });

  // =========================================================================
  // 2. Database Connection Assertion: FAIL CLEARLY in Production
  // =========================================================================
  describe('2. assertDatabaseConnectionInProduction Fail Clearly Gate', () => {
    it('should throw DatabaseUnavailableError when PostgreSQL is unreachable in production', async () => {
      process.env.NODE_ENV = 'production';
      delete process.env.DATABASE_URL;

      await expect(assertDatabaseConnectionInProduction()).rejects.toThrow(DatabaseUnavailableError);
    });

    it('should contain explicit, actionable diagnostic details in the thrown error', async () => {
      process.env.NODE_ENV = 'production';
      delete process.env.DATABASE_URL;

      try {
        await assertDatabaseConnectionInProduction();
        expect.fail('Should have thrown DatabaseUnavailableError');
      } catch (err: any) {
        expect(err).toBeInstanceOf(DatabaseUnavailableError);
        expect(err.code).toBe('POSTGRESQL_UNAVAILABLE');
        expect(err.message).toContain('Production PostgreSQL database is unavailable');
        expect(err.message).toContain('NODE_ENV=production');
      }
    });

    it('should NOT throw in development mode when PostgreSQL is disconnected', async () => {
      process.env.NODE_ENV = 'development';
      delete process.env.DATABASE_URL;

      await expect(assertDatabaseConnectionInProduction()).resolves.toBeUndefined();
    });
  });

  // =========================================================================
  // 3. Health Probe: HTTP 503 Status Code in Production
  // =========================================================================
  describe('3. /api/health Endpoint Response under Production vs Development', () => {
    it('should return HTTP 503 Service Unavailable when PostgreSQL is down in production', async () => {
      process.env.NODE_ENV = 'production';
      delete process.env.DATABASE_URL;

      const res = await request(app).get('/api/health');

      expect(res.status).toBe(503);
      expect(res.body.status).toBe('unhealthy');
      expect(res.body.error).toBe('PostgreSQL Unavailable in Production');
      expect(res.body.database.status).toBe('unavailable');
      expect(res.body.database.error).toBeDefined();
    });

    it('should return HTTP 200 OK with fallback_mode status in development', async () => {
      process.env.NODE_ENV = 'development';
      delete process.env.DATABASE_URL;

      const res = await request(app).get('/api/health');

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.database.status).toBe('fallback_mode');
    });
  });

  // =========================================================================
  // 4. Service-Level Database Error Handling (Zero Silent Data Loss in Prod)
  // =========================================================================
  describe('4. Service-Level handleServiceDbError Enforcement', () => {
    it('should throw DatabaseUnavailableError in production when database query fails', () => {
      process.env.NODE_ENV = 'production';

      const simulatedDbError = new Error('Connection refused to postgresql:5432');
      expect(() => handleServiceDbError(simulatedDbError, 'creating lead')).toThrow(DatabaseUnavailableError);

      try {
        handleServiceDbError(simulatedDbError, 'creating lead');
      } catch (err: any) {
        expect(err.message).toContain('PostgreSQL operation failed in production mode');
        expect(err.message).toContain('creating lead');
        expect(err.message).toContain('Connection refused to postgresql:5432');
      }
    });

    it('should NOT throw in development mode, allowing safe in-memory fallback for local testing', () => {
      process.env.NODE_ENV = 'development';

      const simulatedDbError = new Error('Connection refused to postgresql:5432');
      expect(() => handleServiceDbError(simulatedDbError, 'creating lead')).not.toThrow();
    });
  });
});
