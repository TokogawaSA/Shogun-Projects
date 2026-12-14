import type { Request, Response, NextFunction } from 'express';
import { getRedisClient } from '../config/redis.js';

export const MCP_RATE_LIMIT_BURST_CAPACITY = 20;
export const MCP_RATE_LIMIT_REFILL_PER_MINUTE = 30; // 0.5 tokens / second
export const MCP_RATE_LIMIT_TTL_MS = 120_000; // 2 minutes idle expiry

/**
 * Atomic Redis Lua Token-Bucket script.
 * KEYS[1] = tenant:{tenantId}:mcp:ratelimit
 * ARGV[1] = burstCapacity (e.g. 20)
 * ARGV[2] = refillRatePerMs (e.g. 30 / 60000 = 0.0005)
 * ARGV[3] = nowMs
 * ARGV[4] = requestedTokens (default 1)
 * ARGV[5] = ttlMs
 * Returns: { allowed (0|1), remainingTokens (string), retryAfterMs (integer) }
 */
export const TOKEN_BUCKET_LUA = `
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local refill_per_ms = tonumber(ARGV[2])
local now_ms = tonumber(ARGV[3])
local requested = tonumber(ARGV[4])
local ttl_ms = tonumber(ARGV[5])

local data = redis.call('HMGET', key, 'tokens', 'last_refill')
local tokens = tonumber(data[1])
local last_refill = tonumber(data[2])

if not tokens or not last_refill then
  tokens = capacity
  last_refill = now_ms
else
  local elapsed = math.max(0, now_ms - last_refill)
  local refilled = elapsed * refill_per_ms
  tokens = math.min(capacity, tokens + refilled)
  last_refill = now_ms
end

local allowed = 0
local retry_after_ms = 0

if tokens >= requested then
  tokens = tokens - requested
  allowed = 1
else
  local deficit = requested - tokens
  retry_after_ms = math.ceil(deficit / refill_per_ms)
end

redis.call('HSET', key, 'tokens', tostring(tokens), 'last_refill', tostring(last_refill))
redis.call('PEXPIRE', key, ttl_ms)

return { allowed, tostring(tokens), retry_after_ms }
`;

export interface RateLimitRedisEvalClient {
  eval(script: string, numkeys: number, ...args: (string | number)[]): Promise<unknown>;
  del?(key: string): Promise<number>;
}

export interface TokenBucketCheckResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  retryAfterMs: number;
  capacity: number;
  refillPerMinute: number;
  backend: 'redis-lua' | 'memory-fallback';
}

export interface TokenBucketOptions {
  burstCapacity?: number;
  refillPerMinute?: number;
  tokensRequested?: number;
  nowMs?: number;
  redisClient?: RateLimitRedisEvalClient | null;
}

interface LocalBucketState {
  tokens: number;
  lastRefillMs: number;
  expiresAtMs: number;
}

const localFallbackBuckets = new Map<string, LocalBucketState>();
let redisCircuitOpenUntilMs = 0;

export function buildMcpRateLimitKey(tenantId: string): string {
  const clean = (tenantId || '').trim();
  if (!clean) {
    throw new Error('tenantId is required for MCP rate limiting.');
  }
  return `tenant:${clean}:mcp:ratelimit`;
}

function consumeLocalFallbackBucket(
  key: string,
  capacity: number,
  refillPerMs: number,
  nowMs: number,
  requested: number
): TokenBucketCheckResult {
  const existing = localFallbackBuckets.get(key);
  let tokens = capacity;
  let lastRefillMs = nowMs;

  if (existing && existing.expiresAtMs > nowMs) {
    const elapsed = Math.max(0, nowMs - existing.lastRefillMs);
    tokens = Math.min(capacity, existing.tokens + elapsed * refillPerMs);
    lastRefillMs = nowMs;
  }

  let allowed = false;
  let retryAfterMs = 0;

  if (tokens >= requested) {
    tokens -= requested;
    allowed = true;
  } else {
    const deficit = requested - tokens;
    retryAfterMs = Math.ceil(deficit / refillPerMs);
  }

  localFallbackBuckets.set(key, {
    tokens,
    lastRefillMs,
    expiresAtMs: nowMs + MCP_RATE_LIMIT_TTL_MS,
  });

  return {
    allowed,
    remaining: Math.floor(tokens),
    retryAfterMs,
    retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil(retryAfterMs / 1000)),
    capacity,
    refillPerMinute: Math.round(refillPerMs * 60_000),
    backend: 'memory-fallback',
  };
}

/**
 * Consume tokens from a tenant's atomic Redis Lua token bucket.
 * Falls back cleanly to a local in-memory bucket if Redis is unreachable in dev/CI.
 */
export async function consumeMcpRateLimitToken(
  tenantId: string,
  options?: TokenBucketOptions
): Promise<TokenBucketCheckResult> {
  const key = buildMcpRateLimitKey(tenantId);
  const capacity = options?.burstCapacity ?? MCP_RATE_LIMIT_BURST_CAPACITY;
  const refillPerMinute = options?.refillPerMinute ?? MCP_RATE_LIMIT_REFILL_PER_MINUTE;
  const refillPerMs = refillPerMinute / 60_000;
  const requested = options?.tokensRequested ?? 1;
  const nowMs = options?.nowMs ?? Date.now();

  const explicitClient = options?.redisClient;
  const useDefaultRedis = explicitClient === undefined && Date.now() >= redisCircuitOpenUntilMs;
  const rawDefaultClient = useDefaultRedis ? getRedisClient() : null;
  const defaultRedisUsable =
    rawDefaultClient &&
    (rawDefaultClient.status === 'ready' || rawDefaultClient.status === 'connect');
  const client: RateLimitRedisEvalClient | null =
    explicitClient !== undefined
      ? explicitClient
      : defaultRedisUsable
        ? (rawDefaultClient as unknown as RateLimitRedisEvalClient)
        : null;

  if (client) {
    try {
      const evalResult = (await Promise.race([
        client.eval(
          TOKEN_BUCKET_LUA,
          1,
          key,
          capacity,
          refillPerMs,
          nowMs,
          requested,
          MCP_RATE_LIMIT_TTL_MS
        ),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Redis Lua rate-limit eval timeout')), 1500)
        ),
      ])) as [number | string, string | number, number | string];

      const allowed = Number(evalResult[0]) === 1;
      const remaining = Math.max(0, Math.floor(Number(evalResult[1]) || 0));
      const retryAfterMs = Math.max(0, Math.ceil(Number(evalResult[2]) || 0));

      return {
        allowed,
        remaining,
        retryAfterMs,
        retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil(retryAfterMs / 1000)),
        capacity,
        refillPerMinute,
        backend: 'redis-lua',
      };
    } catch {
      if (explicitClient === undefined) {
        redisCircuitOpenUntilMs = Date.now() + 15_000;
      }
    }
  }

  return consumeLocalFallbackBucket(key, capacity, refillPerMs, nowMs, requested);
}

/**
 * Reset a tenant's rate-limit bucket (used by automated tests and admin diagnostics).
 */
export async function resetMcpRateLimitBucket(
  tenantId: string,
  redisClient?: RateLimitRedisEvalClient | null
): Promise<void> {
  const key = buildMcpRateLimitKey(tenantId);
  localFallbackBuckets.delete(key);

  const rawDefaultClient =
    redisClient === undefined && Date.now() >= redisCircuitOpenUntilMs ? getRedisClient() : null;
  const client =
    redisClient !== undefined
      ? redisClient
      : rawDefaultClient &&
          (rawDefaultClient.status === 'ready' || rawDefaultClient.status === 'connect')
        ? (rawDefaultClient as unknown as RateLimitRedisEvalClient)
        : null;

  if (client && typeof client.del === 'function') {
    try {
      await Promise.race([
        client.del(key),
        new Promise<void>((resolve) => setTimeout(resolve, 1000)),
      ]);
    } catch {
      // Non-blocking cleanup
    }
  }
}

/**
 * Express middleware enforcing the per-tenant atomic Redis Lua Token Bucket.
 * Returns HTTP 429 Too Many Requests with a standard `Retry-After` header when depleted.
 */
export function mcpRateLimiterMiddleware(options?: {
  burstCapacity?: number;
  refillPerMinute?: number;
}) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = (req.user || req.tenantContext)?.tenantId || req.tenantId;
      if (!tenantId) {
        res.status(401).json({ error: 'Unauthorized: Missing tenant context.' });
        return;
      }

      const result = await consumeMcpRateLimitToken(tenantId, {
        burstCapacity: options?.burstCapacity,
        refillPerMinute: options?.refillPerMinute,
      });

      res.setHeader('X-RateLimit-Limit', String(result.capacity));
      res.setHeader('X-RateLimit-Remaining', String(result.remaining));

      if (!result.allowed) {
        res.setHeader('Retry-After', String(result.retryAfterSeconds));
        res.status(429).json({
          error:
            'Too Many Requests: MCP AI rate limit exceeded for this workspace. Please retry after the cooldown window.',
          code: 'MCP_RATE_LIMIT_EXCEEDED',
          retryAfterSeconds: result.retryAfterSeconds,
          burstCapacity: result.capacity,
          refillRatePerMinute: result.refillPerMinute,
        });
        return;
      }

      next();
    } catch (err: any) {
      res.status(500).json({
        error: 'Failed to evaluate MCP rate limit.',
        ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
      });
    }
  };
}
