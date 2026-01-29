import { Router } from 'express';
import { AuthController } from './auth.controller';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { requireRole } from '@/middlewares/rbac.middleware';
import { validate } from '@/middlewares/validate.middleware';
import { registerSchema, loginSchema, refreshSchema } from './auth.validators';
import {
  authRateLimit,
  refreshRateLimit,
} from '@/middlewares/rateLimit.middleware';
import { TokenService } from './tokens/token.service';
import { clearAuthCookies } from '@/utils/auth-cookies';

const tokenService = new TokenService();

const router = Router();
const controller = new AuthController();

router.post('/register', validate(registerSchema), controller.register);
router.post('/login', authRateLimit, validate(loginSchema), controller.login);
router.post('/refresh', refreshRateLimit, validate(refreshSchema), controller.refresh);

router.get('/verify-email', controller.verifyEmail);
router.post('/resend-verification', authMiddleware, authRateLimit, controller.resendVerification);

router.get('/me', authMiddleware, controller.me);
router.get('/sessions', authMiddleware, controller.sessions);

router.post('/logout', authMiddleware, async (req, res) => {
  const refreshToken = req.cookies.refreshToken;

  if (refreshToken) {
    await tokenService.revokeSession(req.user.id, refreshToken);
  }

  clearAuthCookies(res);
  res.json({ success: true });
});

router.post('/logout-all', authMiddleware, async (req, res) => {
  await tokenService.revokeAllSessions(req.user.id);
  res.json({ message: 'Logged out from all devices' });
});


router.get(
  '/admin/dashboard',
  authMiddleware,
  requireRole(['ADMIN']),
  (_req, res) => {
    res.json({ message: 'Welcome Admin' });
  }
);

export default router;
