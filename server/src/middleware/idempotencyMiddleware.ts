import { Request, Response, NextFunction, RequestHandler } from 'express';
import { getRedisClient } from '../config/redis.js';
import { BoundedTtlMap } from '../infra/boundedTtlMap.js';

export const IDEMPOTENCY_TTL_SECONDS = 24 * 60 * 60; // 24 hours
export const IDEMPOTENCY_LOCK_TTL_SECONDS = 30; // 30s in-flight lock

export interface IdempotencyCachedResponse {
  status: number;
  body: unknown;
  cachedAt: string;
}

export interface IdempotencyRedisStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ...args: any[]): Promise<unknown>;
  del(key: string): Promise<unknown>;
}

// Bounded local fallback store ONLY used when Redis is unreachable
const localCache = new BoundedTtlMap<string, string>({
  maxSize: 1000,
  defaultTtlMs: IDEMPOTENCY_TTL_SECONDS * 1000,
});
const localLocks = new BoundedTtlMap<string, boolean>({
  maxSize: 1000,
  defaultTtlMs: IDEMPOTENCY_LOCK_TTL_SECONDS * 1000,
});
let idemRedisCircuitOpenUntil = 0;

export function clearLocalIdempotencyStore(): void {
  localCache.clear();
  localLocks.clear();
}

function withShortTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('IDEM_REDIS_TIMEOUT')), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

function resolveRedis(injected?: IdempotencyRedisStore | null): {
  client: IdempotencyRedisStore | null;
  isDefault: boolean;
} {
  if (injected !== undefined) {
    return { client: injected, isDefault: false };
  }
  if (Date.now() < idemRedisCircuitOpenUntil) {
    return { client: null, isDefault: true };
  }
  try {
    return { client: getRedisClient(), isDefault: true };
  } catch {
    return { client: null, isDefault: true };
  }
}

export function buildIdempotencyRedisKey(tenantId: string, idempotencyKey: string): string {
  return `tenant:${tenantId}:idem:${idempotencyKey}`;
}

export function buildIdempotencyLockKey(tenantId: string, idempotencyKey: string): string {
  return `tenant:${tenantId}:idem:${idempotencyKey}:lock`;
}

async function readCachedResponse(
  key: string,
  injected?: IdempotencyRedisStore | null
): Promise<IdempotencyCachedResponse | null> {
  const { client, isDefault } = resolveRedis(injected);

  if (client) {
    try {
      const raw = await withShortTimeout(client.get(key), 350);
      if (raw) {
        return JSON.parse(raw) as IdempotencyCachedResponse;
      }
    } catch {
      if (isDefault) idemRedisCircuitOpenUntil = Date.now() + 30_000;
    }
  }

  const localHit = localCache.get(key);
  if (localHit) {
    return JSON.parse(localHit) as IdempotencyCachedResponse;
  }
  return null;
}

async function writeCachedResponse(
  key: string,
  payload: IdempotencyCachedResponse,
  ttlSeconds: number,
  injected?: IdempotencyRedisStore | null
): Promise<void> {
  const serialized = JSON.stringify(payload);
  const { client, isDefault } = resolveRedis(injected);

  if (client) {
    try {
      await withShortTimeout(client.set(key, serialized, 'EX', ttlSeconds), 350);
      return;
    } catch {
      if (isDefault) idemRedisCircuitOpenUntil = Date.now() + 30_000;
    }
  }

  // Only populate bounded local fallback when Redis is unavailable
  localCache.set(key, serialized, ttlSeconds * 1000);
}

async function acquireInFlightLock(
  lockKey: string,
  ttlSeconds: number,
  injected?: IdempotencyRedisStore | null
): Promise<boolean> {
  const { client, isDefault } = resolveRedis(injected);

  if (client) {
    try {
      const result = await withShortTimeout(
        client.set(lockKey, '1', 'EX', ttlSeconds, 'NX'),
        350
      );
      return result === 'OK' || result === 1 || result === true;
    } catch {
      if (isDefault) idemRedisCircuitOpenUntil = Date.now() + 30_000;
    }
  }

  if (localLocks.has(lockKey)) {
    return false;
  }
  localLocks.set(lockKey, true, ttlSeconds * 1000);
  return true;
}

async function releaseInFlightLock(
  lockKey: string,
  injected?: IdempotencyRedisStore | null
): Promise<void> {
  localLocks.delete(lockKey);

  const { client, isDefault } = resolveRedis(injected);
  if (!client) return;

  try {
    await withShortTimeout(client.del(lockKey), 350);
  } catch {
    if (isDefault) idemRedisCircuitOpenUntil = Date.now() + 30_000;
  }
}

export interface IdempotencyMiddlewareOptions {
  ttlSeconds?: number;
  lockTtlSeconds?: number;
  redisStore?: IdempotencyRedisStore | null;
}

/**
 * Express middleware enforcing tenant-scoped Idempotency-Key deduplication on POST & PATCH routes.
 * - Cached response found under `tenant:${tenantId}:idem:${idempotencyKey}` -> immediately replays status + JSON body.
 * - Concurrent in-flight lock (`SETNX`) held -> returns HTTP 409 Conflict with `Retry-After: 2`.
 */
export function createIdempotencyMiddleware(
  options?: IdempotencyMiddlewareOptions
): RequestHandler {
  const ttlSeconds = options?.ttlSeconds ?? IDEMPOTENCY_TTL_SECONDS;
  const lockTtlSeconds = options?.lockTtlSeconds ?? IDEMPOTENCY_LOCK_TTL_SECONDS;

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const method = req.method.toUpperCase();
    if (method !== 'POST' && method !== 'PATCH') {
      next();
      return;
    }

    const rawKey = req.header('Idempotency-Key') || req.header('idempotency-key');
    const idempotencyKey = rawKey ? rawKey.trim() : '';
    if (!idempotencyKey) {
      next();
      return;
    }

    const tenantId = req.user?.tenantId || req.tenantId || 'public';
    const cacheKey = buildIdempotencyRedisKey(tenantId, idempotencyKey);
    const lockKey = buildIdempotencyLockKey(tenantId, idempotencyKey);

    try {
      // 1. Check if a completed response is already cached for this Idempotency-Key
      const cached = await readCachedResponse(cacheKey, options?.redisStore);
      if (cached) {
        res.setHeader('X-Idempotency-Replayed', 'true');
        res.setHeader('Idempotency-Key', idempotencyKey);
        res.status(cached.status).json(cached.body);
        return;
      }

      // 2. Acquire in-flight SETNX lock to prevent concurrent duplicate writes
      const acquired = await acquireInFlightLock(lockKey, lockTtlSeconds, options?.redisStore);
      if (!acquired) {
        // Re-check cache in case the first request just completed
        const justCached = await readCachedResponse(cacheKey, options?.redisStore);
        if (justCached) {
          res.setHeader('X-Idempotency-Replayed', 'true');
          res.setHeader('Idempotency-Key', idempotencyKey);
          res.status(justCached.status).json(justCached.body);
          return;
        }

        res.setHeader('Retry-After', '2');
        res.status(409).json({
          error: 'Conflict: A request with this Idempotency-Key is currently in progress. Please retry.',
          idempotencyKey,
        });
        return;
      }

      let lockReleased = false;
      let cacheWriteInFlight = false;
      const releaseOnce = () => {
        if (lockReleased) return;
        lockReleased = true;
        void releaseInFlightLock(lockKey, options?.redisStore);
      };

      const originalJson = res.json.bind(res);
      res.json = ((body: unknown) => {
        const status = res.statusCode || 200;
        if (status < 500) {
          cacheWriteInFlight = true;
          void writeCachedResponse(
            cacheKey,
            {
              status,
              body,
              cachedAt: new Date().toISOString(),
            },
            ttlSeconds,
            options?.redisStore
          ).finally(() => {
            cacheWriteInFlight = false;
            releaseOnce();
          });
        } else {
          releaseOnce();
        }
        res.setHeader('Idempotency-Key', idempotencyKey);
        return originalJson(body);
      }) as Response['json'];

      res.on('close', () => {
        if (!cacheWriteInFlight) releaseOnce();
      });
      res.on('finish', () => {
        if (!cacheWriteInFlight) releaseOnce();
      });

      next();
    } catch (err) {
      await releaseInFlightLock(lockKey, options?.redisStore);
      next(err);
    }
  };
}

export const idempotencyMiddleware = createIdempotencyMiddleware();

export default idempotencyMiddleware;
