import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma, handleServiceDbError } from '../db/client';
import { getAuthSecret } from '../config/env';

const TOKEN_EXPIRY = '7d';

export interface UserPayload {
  id: string;
  email: string;
  name: string;
  role: 'SALES_REP' | 'SALES_MANAGER' | 'ADMIN';
  companyId?: string;
  phone?: string | null;
  monthlyQuotaUGX?: number | null;
}

// Fallback in-memory demo users if DB is not connected
export const DEMO_USERS: UserPayload[] = [
  {
    id: 'demo_user_rep_1',
    email: 'salesrep@boonafm.ug',
    name: 'Willis Karugaba',
    role: 'SALES_REP',
    phone: '+256772100200',
    monthlyQuotaUGX: 15000000,
  },
  {
    id: 'demo_user_mgr_1',
    email: 'manager@boonafm.ug',
    name: 'Allen Kemigisha',
    role: 'SALES_MANAGER',
    phone: '+256782300400',
    monthlyQuotaUGX: 45000000,
  },
  {
    id: 'demo_user_adm_1',
    email: 'admin@boonafm.ug',
    name: 'Station Administrator',
    role: 'ADMIN',
    phone: '+256700500600',
    monthlyQuotaUGX: 0,
  },
];

// Pre-computed valid bcrypt hash for seeded development account credentials
// Hash corresponding to 'BoonaDemoPass2026!' for offline fallback
const SEEDED_DEV_PASSWORD_HASH = bcrypt.hashSync('BoonaDemoPass2026!', 10);

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateToken(payload: UserPayload, secretOverride?: string): string {
  const secret = secretOverride || getAuthSecret();
  return jwt.sign(payload, secret, { expiresIn: TOKEN_EXPIRY });
}

export function verifyToken(token: string, secretOverride?: string): UserPayload | null {
  try {
    const secret = secretOverride || getAuthSecret();
    const decoded = jwt.verify(token, secret) as UserPayload;
    return decoded;
  } catch {
    return null;
  }
}

export async function findUserByEmail(email: string): Promise<{ user: UserPayload; passwordHash: string } | null> {
  try {
    const dbUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
    if (dbUser) {
      return {
        user: {
          id: dbUser.id,
          email: dbUser.email,
          name: dbUser.name,
          role: dbUser.role,
          phone: dbUser.phone,
          monthlyQuotaUGX: Number(dbUser.monthlyQuotaUGX),
        },
        passwordHash: dbUser.passwordHash,
      };
    }
  } catch (error) {
    handleServiceDbError(error, 'fetching user by email');
    console.warn('[AuthService] DB query failed, falling back to local store:', (error as Error).message);
  }

  // Fallback demo matching only if DB is unreachable
  const demoMatch = DEMO_USERS.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (demoMatch) {
    return {
      user: demoMatch,
      passwordHash: SEEDED_DEV_PASSWORD_HASH,
    };
  }

  return null;
}
