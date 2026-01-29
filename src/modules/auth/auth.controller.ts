import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { TokenService } from './tokens/token.service';
import { LoginDTO, RegisterDTO } from './auth.validators';
import { MailService } from '@/services/mail.service';
import { setAuthCookies } from '@/utils/auth-cookies';
import { UnauthorizedError } from '@/errors';
import { ErrorCodes } from '@/shared/error-codes';

const tokenService = new TokenService();
const mailer = new MailService();
const service = new AuthService(mailer);

export class AuthController {

  async register(req: Request, res: Response) {
    const dto = req.body as RegisterDTO;

    const result = await service.register(dto, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(201).json(result);
  }

  async verifyEmail(req: Request, res: Response) {
    const { token } = req.query as { token?: string };

    if (!token) {
      return res.status(400).json({ message: 'Verification token is required' });
    }

    await service.verifyEmail(token);
    res.json({ message: 'Email verified successfully' });
  }

  async resendVerification(req: Request, res: Response) {
    await service.resendVerificationEmail(req.user.id);
    res.json({ message: 'Verification email resent' });
  }

  async login(req: Request, res: Response) {
    const { email, password } = req.body as LoginDTO;

    const tokens = await service.login(
      email,
      password,
      req.headers['user-agent'],
      req.ip,
      {
        'accept-language': req.headers['accept-language'] as string | undefined,
        'sec-ch-ua-platform': req.headers['sec-ch-ua-platform'] as string | undefined,
      }
    );

    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
    res.json({ success: true });
  }

  async me(req: Request, res: Response) {
    const user = await service.getMe(req.user.id);
    res.json({ user });
  }

  async sessions(req: Request, res: Response) {
    const sessions = await service.getSessions(req.user.id);
    res.json({ sessions });
  }

  async refresh(req: Request, res: Response) {
    const refreshToken = req.cookies.refreshToken;

    if (!refreshToken) {
      throw new UnauthorizedError(
        'Missing refresh token',
        ErrorCodes.INVALID_TOKEN
      );
    }

    const tokens = await tokenService.rotateRefreshToken(refreshToken);

    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);

    res.json({ success: true });
  }

}
