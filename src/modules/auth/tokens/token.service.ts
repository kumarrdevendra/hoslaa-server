
import { prisma } from '@/config/prisma';
import { signAccessToken, signRefreshToken } from '@/utils/jwt';
import { SessionService } from '../sessions/session.service';
import { UnauthorizedError } from '@/errors';
import { ErrorCodes } from '@/shared/error-codes';
import dayjs from 'dayjs';

export class TokenService {
  private sessions = new SessionService();

  /**
   * Rotate Refresh Token (Secure)
   */
  async rotateRefreshToken(oldRefreshToken: string) {
  const session = await prisma.session.findUnique({
    where: { refreshToken: oldRefreshToken },
    include: { user: true },
  });

  if (!session || !session.isActive) {
    throw new UnauthorizedError(
      'Invalid refresh token',
      ErrorCodes.INVALID_TOKEN
    );
  }

  if (dayjs().isAfter(session.expiresAt)) {
    throw new UnauthorizedError(
      'Refresh token expired',
      ErrorCodes.TOKEN_EXPIRED
    );
  }

  const newAccessToken = signAccessToken({
    sub: session.userId,
    role: session.user.role,
  });

  const newRefreshToken = signRefreshToken({
    sub: session.userId,
    role: session.user.role,
  });

  await prisma.$transaction(async (tx) => {
    // 1️⃣ Revoke old session
    await tx.session.update({
      where: { id: session.id },
      data: {
        isActive: false,
        revokedAt: new Date(),
      },
    });

    // 2️⃣ Create new session
    await tx.session.create({
      data: {
        userId: session.userId,
        refreshToken: newRefreshToken,
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
        expiresAt: dayjs().add(30, 'days').toDate(),
      },
    });

    // 3️⃣ Audit log
    await tx.authAuditLog.create({
      data: {
        userId: session.userId,
        event: 'REFRESH_TOKEN_ROTATED',
      },
    });
  });

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
}

  /**
   * Logout current session
   */
  async revokeSession(userId: string, refreshToken: string) {
    await prisma.session.update({
      where: { refreshToken },
      data: { isActive: false, revokedAt: new Date() },
    });

    await this.sessions.revokeRefreshToken(userId, refreshToken);
  }

  /**
   * Logout all devices
   */
  async revokeAllSessions(userId: string) {
    await prisma.session.updateMany({
      where: { userId },
      data: { isActive: false, revokedAt: new Date() },
    });

    await this.sessions.revokeAllSessions(userId);
  }
}
