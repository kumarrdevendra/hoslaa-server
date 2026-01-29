import { AuthUser } from '@/modules/auth/types/auth-user';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
