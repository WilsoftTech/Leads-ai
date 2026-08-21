import { Request, Response, NextFunction } from 'express';
import { verifyToken, UserPayload } from './authService';

export interface AuthenticatedRequest extends Request {
  user?: UserPayload;
}

export function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  // Check cookie or Authorization header
  let token: string | undefined = req.cookies?.boona_auth_token;

  if (!token && req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    req.user = undefined;
    return next();
  }

  const payload = verifyToken(token);
  if (payload) {
    req.user = payload;
  } else {
    req.user = undefined;
  }

  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: 'Unauthorized',
      message: 'You must be signed in to access this resource.',
    });
    return;
  }
  next();
}

export function requireRole(allowedRoles: Array<'SALES_REP' | 'SALES_MANAGER' | 'ADMIN'>) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, error: 'Unauthorized', message: 'Authentication required' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: `Role ${req.user.role} does not have permission to access this resource.`,
      });
      return;
    }
    next();
  };
}
