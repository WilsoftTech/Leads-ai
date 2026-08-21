import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import jwt from 'jsonwebtoken';
import {
  hashPassword,
  verifyPassword,
  generateToken,
  verifyToken,
  DEMO_USERS,
} from '../src/server/auth/authService';
import { getAuthSecret, ConfigurationError } from '../src/server/config/env';

describe('Phase 1.2 Authentication & Secret Safety Unit Tests', () => {
  const originalSecret = process.env.AUTH_SECRET;
  const originalJwtSecret = process.env.JWT_SECRET;

  beforeEach(() => {
    process.env.AUTH_SECRET = 'secure_test_auth_secret_for_vitest_runs_only_2026';
    delete process.env.JWT_SECRET;
  });

  afterEach(() => {
    process.env.AUTH_SECRET = originalSecret;
    if (originalJwtSecret) {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  });

  it('should securely hash and verify passwords using bcrypt', async () => {
    const password = 'BoonaSecurePassword2026!';
    const hash = await hashPassword(password);

    expect(hash).not.toBe(password);
    expect(hash.startsWith('$2')).toBe(true);

    const isMatch = await verifyPassword(password, hash);
    expect(isMatch).toBe(true);

    const isWrongMatch = await verifyPassword('WrongPassword', hash);
    expect(isWrongMatch).toBe(false);
  });

  it('should generate and verify valid JWT session tokens with configured secret', () => {
    const testUser = DEMO_USERS[0];
    const token = generateToken(testUser);

    expect(typeof token).toBe('string');
    expect(token.split('.').length).toBe(3);

    const payload = verifyToken(token);
    expect(payload).not.toBeNull();
    expect(payload?.email).toBe(testUser.email);
    expect(payload?.role).toBe('SALES_REP');
  });

  it('should reject invalid, tampered, or forged tokens', () => {
    const tamperedToken = 'header.payload.invalidsignature';
    const result = verifyToken(tamperedToken);
    expect(result).toBeNull();

    // Token signed with a different secret
    const foreignToken = jwt.sign({ email: 'attacker@evil.com', role: 'ADMIN' }, 'attacker_secret_key');
    const foreignResult = verifyToken(foreignToken);
    expect(foreignResult).toBeNull();
  });

  it('should reject expired JWT tokens', () => {
    const secret = getAuthSecret();
    const expiredToken = jwt.sign(
      { id: 'u1', email: 'salesrep@boonafm.ug', name: 'Willis', role: 'SALES_REP' },
      secret,
      { expiresIn: '-1s' }
    );

    const result = verifyToken(expiredToken);
    expect(result).toBeNull();
  });

  it('should throw ConfigurationError when AUTH_SECRET is missing (no static fallback)', () => {
    delete process.env.AUTH_SECRET;
    delete process.env.JWT_SECRET;

    expect(() => getAuthSecret()).toThrow(ConfigurationError);
    expect(() => getAuthSecret()).toThrow(/AUTH_SECRET is required/);
  });

  it('should contain the 3 required foundation role profiles', () => {
    const roles = DEMO_USERS.map((u) => u.role);
    expect(roles).toContain('SALES_REP');
    expect(roles).toContain('SALES_MANAGER');
    expect(roles).toContain('ADMIN');
  });
});
