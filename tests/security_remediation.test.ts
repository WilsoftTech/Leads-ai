import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../src/server/app';
import { generateToken, DEMO_USERS } from '../src/server/auth/authService';
import { getAuthSecret, validateEnvironment, ConfigurationError } from '../src/server/config/env';

describe('Phase 1.2 Security Remediation HTTP Integration Tests', () => {
  const originalAuthSecret = process.env.AUTH_SECRET;
  const originalDemoAuth = process.env.ENABLE_DEMO_AUTH;
  const originalNodeEnv = process.env.NODE_ENV;

  const app = createExpressApp();

  beforeEach(() => {
    process.env.AUTH_SECRET = 'test_secret_for_supertest_integration_2026';
    process.env.ENABLE_DEMO_AUTH = 'false';
  });

  afterEach(() => {
    process.env.AUTH_SECRET = originalAuthSecret;
    process.env.ENABLE_DEMO_AUTH = originalDemoAuth;
    process.env.NODE_ENV = originalNodeEnv;
  });

  // ==========================================
  // SEC-01: Development Password Bypass Tests
  // ==========================================
  describe('SEC-01: Elimination of Password Bypass', () => {
    it('should reject login with an incorrect password (401 Unauthorized)', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'salesrep@boonafm.ug',
          password: 'CompletelyWrongPassword123!',
        });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid credentials');
      expect(res.headers['set-cookie']).toBeUndefined();
    });

    it('should authenticate when provided the correct seeded password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'salesrep@boonafm.ug',
          password: 'BoonaDemoPass2026!',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.email).toBe('salesrep@boonafm.ug');
      expect(res.headers['set-cookie']).toBeDefined();
      expect(res.headers['set-cookie'][0]).toContain('boona_auth_token');
      expect(res.headers['set-cookie'][0]).toContain('HttpOnly');
    });

    it('should reject "Password123!" if it does not match the stored hash (no bypass)', async () => {
      // In this test, the seeded offline hash is configured for 'BoonaDemoPass2026!'
      // Attempting 'Password123!' must be strictly evaluated via bcrypt.compare and fail
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'salesrep@boonafm.ug',
          password: 'Password123!',
        });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid credentials');
    });

    it('should prevent administrators from being authenticated via hardcoded password bypass', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'admin@boonafm.ug',
          password: 'BypassAttempt123!',
        });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid credentials');
    });
  });

  // ==========================================
  // SEC-02: Secure Demo Login Tests
  // ==========================================
  describe('SEC-02: Demo Login Environment Guarding', () => {
    it('should reject demo login when ENABLE_DEMO_AUTH is false or absent (403 Forbidden)', async () => {
      delete process.env.ENABLE_DEMO_AUTH;

      const res = await request(app)
        .post('/api/auth/demo-login')
        .send({ role: 'ADMIN' });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Forbidden');
      expect(res.body.message).toContain('Demo authentication is disabled');
      expect(res.headers['set-cookie']).toBeUndefined();
    });

    it('should reject privilege escalation to ADMIN via demo login when demo auth is disabled', async () => {
      process.env.ENABLE_DEMO_AUTH = 'false';

      const res = await request(app)
        .post('/api/auth/demo-login')
        .send({ role: 'ADMIN' });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Forbidden');
    });

    it('should permit demo login only when ENABLE_DEMO_AUTH=true is explicitly configured', async () => {
      process.env.ENABLE_DEMO_AUTH = 'true';

      const res = await request(app)
        .post('/api/auth/demo-login')
        .send({ role: 'SALES_REP' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.user.role).toBe('SALES_REP');
      expect(res.body.isDemoAccount).toBe(true);
      expect(res.headers['set-cookie']).toBeDefined();
    });

    it('should prevent unauthenticated attackers from bypassing demo environment restriction', async () => {
      process.env.ENABLE_DEMO_AUTH = 'false';

      const res = await request(app)
        .post('/api/auth/demo-login')
        .send({});

      expect(res.status).toBe(403);
    });
  });

  // ==========================================
  // SEC-03: Centralized Secret Configuration Tests
  // ==========================================
  describe('SEC-03: Missing Secrets Validation', () => {
    it('should throw a clear ConfigurationError when AUTH_SECRET is missing', () => {
      delete process.env.AUTH_SECRET;
      delete process.env.JWT_SECRET;

      expect(() => getAuthSecret()).toThrow(ConfigurationError);
    });

    it('should fail server startup validation in production if AUTH_SECRET is missing', () => {
      delete process.env.AUTH_SECRET;
      delete process.env.JWT_SECRET;
      process.env.NODE_ENV = 'production';

      expect(() => validateEnvironment()).toThrow(ConfigurationError);
    });
  });

  // ==========================================
  // RBAC: Role-Based Access Control Tests
  // ==========================================
  describe('RBAC: Server-Side Authorization Enforcement', () => {
    const repUser = DEMO_USERS.find((u) => u.role === 'SALES_REP')!;
    const mgrUser = DEMO_USERS.find((u) => u.role === 'SALES_MANAGER')!;
    const admUser = DEMO_USERS.find((u) => u.role === 'ADMIN')!;

    let repToken: string;
    let mgrToken: string;
    let admToken: string;

    beforeEach(() => {
      repToken = generateToken(repUser);
      mgrToken = generateToken(mgrUser);
      admToken = generateToken(admUser);
    });

    it('should reject unauthenticated requests to protected endpoints (401 Unauthorized)', async () => {
      const res = await request(app).get('/api/users/manager/quotas');
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Unauthorized');
    });

    it('should reject SALES_REP from accessing manager-only endpoints (403 Forbidden)', async () => {
      const res = await request(app)
        .get('/api/users/manager/quotas')
        .set('Authorization', `Bearer ${repToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Forbidden');
      expect(res.body.message).toContain('Role SALES_REP does not have permission');
    });

    it('should reject SALES_REP from accessing admin-only endpoints (403 Forbidden)', async () => {
      const res = await request(app)
        .get('/api/users/admin/audit-summary')
        .set('Authorization', `Bearer ${repToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Forbidden');
    });

    it('should reject SALES_MANAGER from accessing admin-only endpoints (403 Forbidden)', async () => {
      const res = await request(app)
        .get('/api/users/admin/audit-summary')
        .set('Authorization', `Bearer ${mgrToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Forbidden');
    });

    it('should allow SALES_MANAGER to access manager-only endpoints (200 OK)', async () => {
      const res = await request(app)
        .get('/api/users/manager/quotas')
        .set('Authorization', `Bearer ${mgrToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should allow ADMIN to access both manager and admin endpoints (200 OK)', async () => {
      const resManager = await request(app)
        .get('/api/users/manager/quotas')
        .set('Authorization', `Bearer ${admToken}`);
      expect(resManager.status).toBe(200);

      const resAdmin = await request(app)
        .get('/api/users/admin/audit-summary')
        .set('Authorization', `Bearer ${admToken}`);
      expect(resAdmin.status).toBe(200);
      expect(resAdmin.body.success).toBe(true);
    });
  });
});
