import { Router, Request, Response } from 'express';
import { prisma, getDatabasePoolConfig } from '../config/db.js';
import { evaluateDataResidency } from '../config/env.js';
import { getRedisClient, getRedisSslConfig } from '../config/redis.js';
import { PRESIGNED_URL_TTL_SECONDS } from '../services/storageService.js';

export const healthRouter = Router();

const REDIS_PING_TIMEOUT_MS = 350;

function getServiceVersion(): string {
  return process.env.APP_VERSION || process.env.GIT_SHA || '1.0.0';
}

async function probeRedisHealth(): Promise<'connected' | 'disconnected' | 'disabled'> {
  if (
    process.env.NODE_ENV === 'test' &&
    !process.env.REDIS_URL &&
    process.env.ENABLE_REDIS !== 'true'
  ) {
    return 'disabled';
  }
  if (process.env.ENABLE_REDIS === 'false') {
    return 'disabled';
  }
  try {
    const client = getRedisClient();
    const pong = await Promise.race([
      client.ping(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('REDIS_PING_TIMEOUT')), REDIS_PING_TIMEOUT_MS)
      ),
    ]);
    return pong === 'PONG' ? 'connected' : 'disconnected';
  } catch {
    return 'disconnected';
  }
}

/**
 * GET /api/v1/health
 * Lightweight liveness & dependency connectivity probe (PostgreSQL, Redis, uptime, version).
 */
healthRouter.get('/', async (_req: Request, res: Response) => {
  const version = getServiceVersion();
  const uptimeSeconds = Math.floor(process.uptime());
  try {
    const [, redisStatus] = await Promise.all([
      prisma.$queryRaw`SELECT 1`,
      probeRedisHealth(),
    ]);
    res.json({
      status: 'ok',
      service: 'shogun-server',
      version,
      uptimeSeconds,
      database: 'connected',
      redis: redisStatus,
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    const redisStatus = await probeRedisHealth();
    res.status(503).json({
      status: 'degraded',
      service: 'shogun-server',
      version,
      uptimeSeconds,
      database: 'disconnected',
      redis: redisStatus,
      ...(process.env.NODE_ENV === 'development' ? { error: err.message } : {}),
      timestamp: new Date().toISOString(),
    });
  }
});

/**
 * GET /api/v1/health/residency
 * Returns active South African data residency region, database/Redis TLS encryption status,
 * PgBouncer transaction pooling status, and POPIA Section 19 & Section 72 compliance flags.
 */
healthRouter.get('/residency', async (_req: Request, res: Response) => {
  const residencyAudit = evaluateDataResidency(process.env, { logWarnings: false });
  const dbPool = getDatabasePoolConfig(process.env);
  const redisSsl = getRedisSslConfig(process.env);

  let dbConnected = false;
  let sessionSslActive: boolean | null = null;

  const [redisStatus] = await Promise.all([
    probeRedisHealth(),
    (async () => {
      try {
        await prisma.$queryRaw`SELECT 1`;
        dbConnected = true;

        try {
          const sslRows = await prisma.$queryRaw<Array<{ ssl: boolean }>>`
            SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid()
          `;
          if (Array.isArray(sslRows) && sslRows.length > 0 && typeof sslRows[0]?.ssl === 'boolean') {
            sessionSslActive = sslRows[0].ssl;
          }
        } catch {
          // pg_stat_ssl view may be restricted on managed PgBouncer proxies; rely on configured TLS state
        }
      } catch {
        dbConnected = false;
      }
    })(),
  ]);

  const isProd = (process.env.NODE_ENV || 'development') === 'production';
  const dbTlsEnforced = Boolean(dbPool.ssl && dbPool.ssl.rejectUnauthorized);
  const redisTlsEnforced = Boolean(redisSsl && redisSsl.rejectUnauthorized);
  const section19Compliant = isProd ? dbTlsEnforced && redisTlsEnforced : true;
  const section72Compliant = residencyAudit.enforced && residencyAudit.compliant;

  const statusCode = dbConnected ? 200 : 503;

  res.status(statusCode).json({
    status: dbConnected && residencyAudit.compliant ? 'ok' : 'degraded',
    service: 'shogun-server',
    version: getServiceVersion(),
    uptimeSeconds: Math.floor(process.uptime()),
    environment: process.env.NODE_ENV || 'development',
    region: residencyAudit.region,
    activeRegion: residencyAudit.region,
    timezone: residencyAudit.timezone,
    databaseEncryption: {
      connected: dbConnected,
      tlsEnforced: dbTlsEnforced,
      ssl: dbPool.ssl,
      sessionSslActive: sessionSslActive ?? dbTlsEnforced,
      pooling: {
        mode: dbPool.poolMode,
        pgbouncerCompatible: dbPool.pgbouncer,
        statementCacheSize: dbPool.statementCacheSize,
        connectionLimit: dbPool.connectionLimit,
      },
    },
    redisEncryption: {
      status: redisStatus,
      connected: redisStatus === 'connected',
      tlsEnforced: redisTlsEnforced,
      ssl: redisSsl ?? false,
    },
    popiaCompliance: {
      compliant: section19Compliant && section72Compliant,
      section19SecuritySafeguards: section19Compliant,
      section72CrossBorderTransferControls: section72Compliant,
      enforceLocalResidency: residencyAudit.enforced,
      tenantIsolatedStorage: true,
      presignedUrlMaxTtlSeconds: PRESIGNED_URL_TTL_SECONDS,
      violations: residencyAudit.violations,
    },
    timestamp: new Date().toISOString(),
  });
});

export default healthRouter;
