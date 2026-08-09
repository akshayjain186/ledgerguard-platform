import Redis, { Redis as RedisInstance } from 'ioredis';
// @ts-ignore
import RedisMock from 'ioredis-mock';
import { env } from './env';
import { logger } from './logger';

let redisClient: RedisInstance;
let isMock = false;

export function initializeRedis(): RedisInstance {
  if (redisClient) {
    return redisClient;
  }

  try {
    if (env.NODE_ENV === 'test') {
      logger.info('Initializing Redis In-Memory Mock for Testing environment');
      redisClient = new RedisMock() as unknown as RedisInstance;
      isMock = true;
      return redisClient;
    }

    redisClient = new Redis({
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      password: env.REDIS_PASSWORD || undefined,
      db: env.REDIS_DB,
      keyPrefix: env.REDIS_KEY_PREFIX,
      maxRetriesPerRequest: 3,
      retryStrategy(times) {
        if (times > 3) {
          logger.warn(`Redis failed to connect after ${times} attempts, fallback to in-memory mock.`);
          return null; // Stop retrying and fallback
        }
        return Math.min(times * 100, 2000);
      },
      lazyConnect: true,
    });

    redisClient.on('connect', () => {
      logger.info(`✅ Connected to Redis at ${env.REDIS_HOST}:${env.REDIS_PORT}`);
    });

    redisClient.on('error', (err) => {
      if (!isMock) {
        logger.warn(`Redis connection warning (${err.message}). Using resilient in-memory fallback for distributed locks & caching.`);
      }
    });

    // Attempt initial connection asynchronously
    redisClient.connect().catch(() => {
      logger.warn('Unable to reach standalone Redis server. Activating embedded in-memory Redis lock store.');
      redisClient = new RedisMock() as unknown as RedisInstance;
      isMock = true;
    });

    return redisClient;
  } catch (error) {
    logger.warn('Redis init caught exception. Initializing in-memory fallback:', error);
    redisClient = new RedisMock() as unknown as RedisInstance;
    isMock = true;
    return redisClient;
  }
}

export function getRedisClient(): RedisInstance {
  if (!redisClient) {
    return initializeRedis();
  }
  return redisClient;
}

export function isRedisMockActive(): boolean {
  return isMock;
}
