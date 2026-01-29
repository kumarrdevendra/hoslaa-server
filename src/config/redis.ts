// src/config/redis.ts
import { createClient } from 'redis';

export const redis = createClient({
  url: process.env.REDIS_URL,
});

export const connectRedis = async (): Promise<void> => {
  redis.on('error', (err) => {
    console.error('Redis error', err);
  });

  if (!redis.isOpen) {
    await redis.connect();
    console.log('Redis connected');
  }
};
