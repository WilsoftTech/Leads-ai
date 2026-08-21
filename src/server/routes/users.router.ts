import { Router, Response } from 'express';
import { prisma } from '../db/client';
import { authMiddleware, requireAuth, requireRole, AuthenticatedRequest } from '../auth/authMiddleware';
import { DEMO_USERS } from '../auth/authService';

export const usersRouter = Router();

usersRouter.use(authMiddleware);

// GET /api/users - list sales team members (Any authenticated user)
usersRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const dbUsers = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        phone: true,
        monthlyQuotaUGX: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { name: 'asc' },
    });

    if (dbUsers.length > 0) {
      res.json({
        users: dbUsers.map((u) => ({
          ...u,
          monthlyQuotaUGX: Number(u.monthlyQuotaUGX),
        })),
        source: 'database',
      });
      return;
    }
  } catch (error) {
    console.warn('[UsersRouter] DB query fallback to demo users');
  }

  // Fallback demo users list
  res.json({
    users: DEMO_USERS.map((u) => ({
      ...u,
      isActive: true,
      createdAt: new Date().toISOString(),
    })),
    source: 'seed_memory',
  });
});

// GET /api/users/manager/quotas - Manager-only quota overview
usersRouter.get(
  '/manager/quotas',
  requireRole(['SALES_MANAGER', 'ADMIN']),
  (req: AuthenticatedRequest, res: Response) => {
    res.json({
      success: true,
      message: 'Manager quota review access granted',
      teamTotalQuotaUGX: 60000000,
      authorizedRole: req.user?.role,
    });
  }
);

// GET /api/users/admin/audit-summary - Admin-only system overview
usersRouter.get(
  '/admin/audit-summary',
  requireRole(['ADMIN']),
  (req: AuthenticatedRequest, res: Response) => {
    res.json({
      success: true,
      message: 'Administrative security audit access granted',
      authorizedRole: req.user?.role,
    });
  }
);
