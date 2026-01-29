import { redis } from '@/config/redis';
import { hashRefreshToken } from '@/utils/refreshTokenHash';
import { randomUUID } from 'crypto';

export class SessionService {

  private key(userId: string, sessionId: string, hash: string) {
    return `session:${userId}:${sessionId}:${hash}`;
  }

  async storeRefreshToken(userId: string, refreshToken: string, userAgent?: string, ip?: string) {
    const hash = hashRefreshToken(refreshToken);
    const sessionId = randomUUID();

    const data = {
      sessionId,
      userAgent,
      ip,
      createdAt: Date.now(),
    };

    await redis.set(
      this.key(userId, sessionId, hash),
      JSON.stringify(data),
      { EX: 30 * 24 * 60 * 60 }
    );

    return sessionId;
  }

  async verifyRefreshToken(userId: string, refreshToken: string) {
    const hash = hashRefreshToken(refreshToken);
    const keys = await redis.keys(`session:${userId}:*:${hash}`);
    return keys.length > 0;
  }

  async revokeRefreshToken(userId: string, refreshToken: string) {
    const hash = hashRefreshToken(refreshToken);
    const keys = await redis.keys(`session:${userId}:*:${hash}`);
    if (keys.length) await redis.del(keys);
  }

  async revokeAllSessions(userId: string) {
    let cursor = '0';
    const keys: string[] = [];

    do {
      const { cursor: next, keys: batch } = await redis.scan(cursor, {
        MATCH: `session:${userId}:*`,
        COUNT: 100,
      });

      cursor = next;
      keys.push(...batch);
    } while (cursor !== '0');

    if (keys.length) await redis.del(keys);
  }
}
