import { User } from '@/generated/prisma/client';
import { prisma } from '@/config/prisma';

export class AuthRepository {
  async findUserByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  }

  async findUserById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  }

  async createUser(data: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
  }): Promise<User> {
    return prisma.user.create({ data });
  }

  async createSession(data: {
    userId: string;
    refreshToken: string;
    userAgent?: string;
    ipAddress?: string;
    expiresAt: Date;
  }) {
    return prisma.session.create({ data });
  }

  async revokeSession(refreshToken: string) {
    return prisma.session.update({
      where: { refreshToken },
      data: { isActive: false, revokedAt: new Date() },
    });
  }

  async revokeAllDbSessions(userId: string) {
    return prisma.session.updateMany({
      where: { userId },
      data: { isActive: false, revokedAt: new Date() },
    });
  }

  // ✅ Get active sessions (Google-style devices list)
  async getSessions(userId: string) {
    return prisma.session.findMany({
      where: { userId, isActive: true },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        expiresAt: true,
      },
    });
  }
}
