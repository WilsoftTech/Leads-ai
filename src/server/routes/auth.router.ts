import { Router, Response } from 'express';
import { z } from 'zod';
import {
  findUserByEmail,
  verifyPassword,
  generateToken,
  DEMO_USERS,
  UserPayload,
} from '../auth/authService';
import { AuthenticatedRequest } from '../auth/authMiddleware';
import { isDemoAuthEnabled } from '../config/env';
import { prisma } from '../db/client';

export const authRouter = Router();

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const DemoLoginSchema = z.object({
  role: z.enum(['SALES_REP', 'SALES_MANAGER', 'ADMIN']).default('SALES_REP'),
});

// Helper to set cookie
function setAuthCookie(res: Response, token: string) {
  res.cookie('boona_auth_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
}

// POST /api/auth/login
authRouter.post('/login', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const parseResult = LoginSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({ error: 'Invalid input', details: parseResult.error.flatten() });
      return;
    }

    const { email, password } = parseResult.data;
    const userRecord = await findUserByEmail(email);

    if (!userRecord) {
      res.status(401).json({ error: 'Invalid credentials', message: 'No account found with this email.' });
      return;
    }

    // Strictly verify password hash via bcrypt comparison - no bypasses permitted
    const isMatch = await verifyPassword(password, userRecord.passwordHash);

    if (!isMatch) {
      res.status(401).json({ error: 'Invalid credentials', message: 'Incorrect password provided.' });
      return;
    }

    const token = generateToken(userRecord.user);
    setAuthCookie(res, token);

    // Record audit log if possible
    try {
      await prisma.auditLog.create({
        data: {
          userId: userRecord.user.id.startsWith('demo_') ? null : userRecord.user.id,
          entityType: 'AUTH',
          entityId: userRecord.user.id,
          action: 'LOGIN',
          newState: { email: userRecord.user.email, role: userRecord.user.role },
          ipAddress: req.ip || '127.0.0.1',
        },
      });
    } catch {
      // Non-blocking audit log
    }

    res.json({
      success: true,
      token,
      user: userRecord.user,
    });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error', message: (error as Error).message });
  }
});

// POST /api/auth/demo-login
authRouter.post('/demo-login', async (req: AuthenticatedRequest, res: Response) => {
  try {
    // Strictly guard demo login behind explicit environment flag
    if (!isDemoAuthEnabled()) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Demo authentication is disabled. Set ENABLE_DEMO_AUTH=true in a non-production environment to enable demo login.',
      });
      return;
    }

    const parseResult = DemoLoginSchema.safeParse(req.body);
    const role = parseResult.success ? parseResult.data.role : 'SALES_REP';

    const demoUser: UserPayload = DEMO_USERS.find((u) => u.role === role) || DEMO_USERS[0];
    const token = generateToken(demoUser);
    setAuthCookie(res, token);

    res.json({
      success: true,
      token,
      user: demoUser,
      isDemoAccount: true,
    });
  } catch (error) {
    res.status(500).json({ error: 'Demo login failed', message: (error as Error).message });
  }
});

// POST /api/auth/logout
authRouter.post('/logout', (req: AuthenticatedRequest, res: Response) => {
  res.clearCookie('boona_auth_token');
  res.json({ success: true, message: 'Logged out successfully' });
});

// GET /api/auth/me
authRouter.get('/me', (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    res.status(401).json({ authenticated: false, user: null });
    return;
  }
  res.json({ authenticated: true, user: req.user });
});
