import { Redis, RedisOptions } from 'ioredis';
import { extractHostname, isInternalPrivateHost, parseEnv } from './env.js';

export interface RedisSslConfig {
  rejectUnauthorized: boolean;
}

/**
 * Resolve POPIA Section 19 TLS settings for Redis / BullMQ connections.
 * Enforces `ssl: { rejectUnauthorized: true }` in production.
 */
export function getRedisSslConfig(rawEnv: NodeJS.ProcessEnv = process.env): RedisSslConfig | undefined {
  const cfg = parseEnv(rawEnv);
  const isProd = cfg.NODE_ENV === 'production';
  const isTlsUrl = Boolean(cfg.REDIS_URL?.startsWith('rediss://'));
  const targetHost = cfg.REDIS_URL ? extractHostname(cfg.REDIS_URL) : cfg.REDIS_HOST;
  const allowInsecureInternalVpc =
    isProd &&
    cfg.ALLOW_INSECURE_INTERNAL_VPC &&
    rawEnv.REDIS_TLS === 'false' &&
    !isTlsUrl &&
    isInternalPrivateHost(targetHost);

  if (allowInsecureInternalVpc) {
    return undefined;
  }

  if (isProd || cfg.REDIS_TLS || isTlsUrl) {
    return { rejectUnauthorized: true };
  }

  return undefined;
}

/**
 * Construct Redis connection options from environment variables.
 * Enforces strict TLS (`tls: { rejectUnauthorized: true }`) in production.
 */
export function getRedisOptions(
  rawEnv: NodeJS.ProcessEnv = process.env,
  overrides?: Partial<RedisOptions>
): RedisOptions {
  const cfg = parseEnv(rawEnv);
  const sslConfig = getRedisSslConfig(rawEnv);

  const retryStrategy = (times: number) => {
    if (times > 3) {
      return null; // Stop retrying to prevent hanging without Redis server
    }
    return Math.min(times * 200, 1000);
  };

  const base: RedisOptions = cfg.REDIS_URL
    ? {
        tls: sslConfig,
        maxRetriesPerRequest: null, // Required by BullMQ blocking workers
        enableReadyCheck: false,
        lazyConnect: true,
        retryStrategy,
      }
    : {
        host: cfg.REDIS_HOST,
        port: cfg.REDIS_PORT,
        password: cfg.REDIS_PASSWORD || undefined,
        tls: sslConfig,
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
        lazyConnect: true,
        retryStrategy,
      };

  return overrides ? { ...base, ...overrides } : base;
}

export const redisConnectionOptions: RedisOptions = getRedisOptions(process.env);

const trackedClients = new Set<Redis>();

function instantiateRedis(
  rawEnv: NodeJS.ProcessEnv = process.env,
  overrides?: Partial<RedisOptions>
): Redis {
  const options = getRedisOptions(rawEnv, overrides);
  const url = rawEnv.REDIS_URL;
  const client = url ? new Redis(url, options) : new Redis(options);

  client.on('error', () => {
    // Suppress unhandled EventEmitter crash when Redis server is offline
  });

  trackedClients.add(client);
  return client;
}

/**
 * Factory function for dedicated Redis connections (e.g. Pub/Sub pairs).
 * Tracked automatically so `disconnectRedis()` releases all sockets on shutdown.
 */
export function createRedisConnection(
  rawEnv: NodeJS.ProcessEnv = process.env,
  overrides?: Partial<RedisOptions>
): Redis {
  return instantiateRedis(rawEnv, overrides);
}

// 1. Fast-fail singleton KV client for Express middleware, rate-limiting & PII vault
let defaultKvClient: Redis | null = null;

export function getRedisClient(): Redis {
  if (!defaultKvClient) {
    defaultKvClient = instantiateRedis(process.env, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      connectTimeout: 1500,
    });
  }
  return defaultKvClient;
}

// 2. Shared non-blocking BullMQ Queue producer connection (replaces 11 redundant Queue connections)
let sharedQueueProducerClient: Redis | null = null;

export function getSharedQueueProducerRedis(): Redis {
  if (!sharedQueueProducerClient) {
    sharedQueueProducerClient = instantiateRedis(process.env, {
      maxRetriesPerRequest: null,
    });
  }
  return sharedQueueProducerClient;
}

// 3. Shared BullMQ Worker base connection (BullMQ calls .duplicate() internally only for blocking commands)
let sharedWorkerBaseClient: Redis | null = null;

export function getSharedWorkerBaseRedis(): Redis {
  if (!sharedWorkerBaseClient) {
    sharedWorkerBaseClient = instantiateRedis(process.env, {
      maxRetriesPerRequest: null,
    });
  }
  return sharedWorkerBaseClient;
}

/**
 * Gracefully quit and release ALL tracked Redis connections (KV, Queue producer, Worker base, Pub/Sub).
 */
export async function disconnectRedis(): Promise<void> {
  const clients = Array.from(trackedClients);
  trackedClients.clear();
  defaultKvClient = null;
  sharedQueueProducerClient = null;
  sharedWorkerBaseClient = null;

  await Promise.allSettled(
    clients.map(async (client) => {
      try {
        await client.quit();
      } catch {
        client.disconnect();
      }
    })
  );
}

export default getRedisClient;
