import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import { redis } from '@/config/redis';
import type { RedisReply } from 'rate-limit-redis';
import type { Request } from 'express';

// ================================
// Redis sendCommand wrapper (node-redis v4)
// ================================
const sendRedisCommand = (...args: string[]): Promise<RedisReply> => {
  return redis.sendCommand(args) as Promise<RedisReply>;
};

// ================================
// GLOBAL API RATE LIMIT (memory store OK)
// ================================
export const globalRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests. Try again later.' },
});

// ================================
// AUTH LOGIN / REGISTER RATE LIMIT
// ================================
export const authRateLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many login attempts. Try again later.' },

  store: new RedisStore({
    sendCommand: sendRedisCommand,
  }),

  // ✅ IPv6-safe key generator
  keyGenerator: (req: Request): string => {
    return ipKeyGenerator(req.ip ?? '');
  },
});

// ================================
// REFRESH TOKEN RATE LIMIT
// ================================
export const refreshRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many refresh requests. Try again later.' },

  store: new RedisStore({
    sendCommand: sendRedisCommand,
  }),

  keyGenerator: (req: Request): string => {
    return ipKeyGenerator(req.ip ?? '');
  },
});
