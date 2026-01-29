import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '@/utils/jwt.js';
import { AuthUser } from '@/modules/auth/auth.types.js';

export const authMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ message: 'Unauthorized' });

  const token = authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Invalid token' });

  try {
    const payload = verifyAccessToken(token);

    req.user = {
      id: payload.sub,
      role: payload.role as AuthUser['role'],
    };

    next();
  } catch {
    return res.status(401).json({ message: 'Token expired or invalid' });
  }
};
