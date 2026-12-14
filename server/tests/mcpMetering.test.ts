import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import jwt from 'jsonwebtoken';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/db.js';
import { disconnectRedis } from '../src/config/redis.js';
import { withTenantTx } from '../src/utils/tenantTx.js';
import { withPopiaRlsTx } from '../src/utils/popiaTenantRls.js';
import { setOffshoreAiProcessing } from '../src/utils/tenantConfig.js';
import { resetMcpRateLimitBucket } from '../src/mcp/mcpRateLimiter.js';
import {
  decryptByokApiKey,
  getOrInitTenantAiQuota,
} from '../src/mcp/mcpMeteringMiddleware.js';

const JWT_SECRET =
  process.env.JWT_SECRET || 'super_secret_jwt_key_change_in_production_32chars_min';

function signTestJwt(claims: {
  userId: string;
  tenantId: string;
  email: string;
  role: string;
  isTenantAdmin: boolean;
}): string {
  return jwt.sign(claims, JWT_SECRET, { expiresIn: '1h' });
}

describe('Phase 2 – MCP Token-Bucket Rate Limiter, AI Credit Metering & BYOK Guard', () => {
  const tenantId = crypto.randomUUID();
  const suffix = tenantId.slice(0, 8);
  let server: http.Server;
  let baseUrl = '';
  let adminToken = '';
  let memberToken = '';
  let accountId = '';

  beforeAll(async () => {
    await prisma.tenant.create({
      data: {
        id: tenantId,
        name: `MCP Metering Test Tenant (${suffix})`,
      },
    });

    const [adminUser, memberUser] = await Promise.all([
      prisma.user.create({
        data: {
          tenantId,
          email: `mcp.admin.${suffix}@shogun.co.za`,
          passwordHash: 'hashed_pw',
          displayName: 'Thabo Mokoena',
          role: 'admin',
          isTenantAdmin: true,
        },
      }),
      prisma.user.create({
        data: {
          tenantId,
          email: `mcp.member.${suffix}@shogun.co.za`,
          passwordHash: 'hashed_pw',
          displayName: 'Lerato Dlamini',
          role: 'developer',
          isTenantAdmin: false,
        },
      }),
    ]);

    adminToken = signTestJwt({
      userId: adminUser.id,
      tenantId,
      email: adminUser.email,
      role: 'admin',
      isTenantAdmin: true,
    });

    memberToken = signTestJwt({
      userId: memberUser.id,
      tenantId,
      email: memberUser.email,
      role: 'developer',
      isTenantAdmin: false,
    });

    // Enable POPIA Section 72 offshore AI consent for this test tenant
    await setOffshoreAiProcessing(tenantId, true, adminUser.id);

    // Seed an Account containing SA PII so piiRedactor redacts fields on every MCP call
    const account = await withTenantTx(tenantId, (tx) =>
      tx.account.create({
        data: {
          tenantId,
          accountNumber: `ACC-MCP-${suffix}`,
          accountName: 'Sandton Cloud Infrastructure (Pty) Ltd',
          email: `finance.${suffix}@sandtoncloud.co.za`,
          primaryPhone: '+27 82 555 0199',
          assignedUserId: adminUser.id,
          createdById: adminUser.id,
        },
      })
    );
    accountId = account.id;

    // Initialize quota & clear rate-limit bucket
    await getOrInitTenantAiQuota(tenantId);
    await resetMcpRateLimitBucket(tenantId);

    // Start ephemeral HTTP server
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await resetMcpRateLimitBucket(tenantId).catch(() => {});
    if (server) {
      server.closeAllConnections?.();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    try {
      await withTenantTx(tenantId, (tx) =>
        tx.account.deleteMany({ where: { id: accountId } })
      );
      await withPopiaRlsTx(tenantId, async (tx, tenantUuid) => {
        await tx.mcpExecutionLedger.deleteMany({ where: { tenantId: tenantUuid } });
        await tx.tenantAiQuota.deleteMany({ where: { tenantId: tenantUuid } });
      });
    } catch {
      // Non-blocking cleanup
    }
    await disconnectRedis().catch(() => {});
    await prisma.$disconnect();
  });

  it('enforces burst capacity of 20 requests and returns HTTP 429 with Retry-After across 25 rapid MCP requests', async () => {
    await resetMcpRateLimitBucket(tenantId);

    const results: Array<{ status: number; retryAfter: string | null; body: any }> = [];

    // Fire 25 rapid MCP requests sequentially in tight loop (well under 1 refill interval)
    // to deterministically exhaust the 20-token burst bucket
    const promises = Array.from({ length: 25 }, () =>
      fetch(`${baseUrl}/api/v1/mcp/summarize-account`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
          'x-mcp-agent': 'Sentinel',
        },
        body: JSON.stringify({ accountId }),
      }).then(async (res) => ({
        status: res.status,
        retryAfter: res.headers.get('retry-after'),
        body: await res.json(),
      }))
    );

    results.push(...(await Promise.all(promises)));

    const okCount = results.filter((r) => r.status === 200).length;
    const rateLimited = results.filter((r) => r.status === 429);

    expect(okCount).toBe(20);
    expect(rateLimited.length).toBe(5);

    for (const limited of rateLimited) {
      expect(limited.retryAfter).toBeTruthy();
      expect(Number(limited.retryAfter)).toBeGreaterThanOrEqual(1);
      expect(limited.body.code).toBe('MCP_RATE_LIMIT_EXCEEDED');
    }
  });

  it('returns HTTP 402 Payment Required when creditsUsed >= monthlyCreditsIncluded and byokEnabled is false', async () => {
    await resetMcpRateLimitBucket(tenantId);

    // Exhaust monthly included credits with top-up = 0 and BYOK disabled
    await withPopiaRlsTx(tenantId, async (tx, tenantUuid) => {
      await tx.tenantAiQuota.update({
        where: { tenantId: tenantUuid },
        data: {
          monthlyCreditsIncluded: 1500,
          creditsUsed: 1500,
          topUpCreditsBalance: 0,
          byokEnabled: false,
        },
      });
    });

    const res = await fetch(`${baseUrl}/api/v1/mcp/summarize-account`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
        'x-mcp-agent': 'Worker',
      },
      body: JSON.stringify({ accountId }),
    });
    const body: any = await res.json();

    expect(res.status).toBe(402);
    expect(body.code).toBe('MCP_AI_CREDITS_EXHAUSTED');
    expect(body.quota.creditsUsed).toBe(1500);
    expect(body.quota.remainingCredits).toBe(0);
    expect(body.quota.byokEnabled).toBe(false);
  });

  it('enforces admin-only BYOK & usage governance, encrypts BYOK keys with AES-256-GCM, and keeps POPIA PII redaction active when BYOK is enabled', async () => {
    await resetMcpRateLimitBucket(tenantId);

    // 1. Non-admin member is blocked from governance endpoints
    const memberUsageRes = await fetch(`${baseUrl}/api/v1/mcp/usage`, {
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    expect(memberUsageRes.status).toBe(403);

    const memberByokRes = await fetch(`${baseUrl}/api/v1/mcp/byok`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${memberToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        byokEnabled: true,
        byokProvider: 'OPENAI',
        apiKey: 'sk-member-should-fail-1234',
      }),
    });
    expect(memberByokRes.status).toBe(403);

    // 2. Tenant Admin configures BYOK even while workspace credits are at 1500/1500
    const rawKey = 'sk-proj-shogun-byok-za-secret-9876';
    const byokRes = await fetch(`${baseUrl}/api/v1/mcp/byok`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        byokEnabled: true,
        byokProvider: 'OPENAI',
        apiKey: rawKey,
      }),
    });
    const byokBody: any = await byokRes.json();

    expect(byokRes.status).toBe(200);
    expect(byokBody.byok.byokEnabled).toBe(true);
    expect(byokBody.byok.byokProvider).toBe('OPENAI');
    expect(byokBody.byok.hasEncryptedKey).toBe(true);
    expect(byokBody.byok.maskedApiKey).toContain('9876');
    expect(byokBody.byok.maskedApiKey).not.toBe(rawKey);

    // Confirm AES-256-GCM ciphertext at rest in PostgreSQL
    const dbQuota = await getOrInitTenantAiQuota(tenantId);
    expect(dbQuota.encryptedByokApiKey?.startsWith('aes256gcm:v1:')).toBe(true);
    expect(decryptByokApiKey(dbQuota.encryptedByokApiKey!)).toBe(rawKey);

    // 3. MCP request now succeeds despite 1500/1500 credits used, charges 0 credits, and STILL redacts PII
    const mcpRes = await fetch(`${baseUrl}/api/v1/mcp/summarize-account`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
        'x-mcp-agent': 'Auditor',
      },
      body: JSON.stringify({
        accountId,
        note: 'Client SA phone +27 82 555 0199 and email audit@shogun.co.za',
      }),
    });
    expect(mcpRes.status).toBe(200);

    // 4. Verify GET /api/v1/mcp/usage reflects BYOK execution with redactedFieldCount > 0 and 0 credits charged
    const usageRes = await fetch(`${baseUrl}/api/v1/mcp/usage`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const usageBody: any = await usageRes.json();

    expect(usageRes.status).toBe(200);
    expect(usageBody.byok.byokEnabled).toBe(true);
    expect(usageBody.rateLimits.burstCapacity).toBe(20);
    expect(usageBody.rateLimits.refillRatePerMinute).toBe(30);
    expect(usageBody.agentBreakdown.Auditor.executions).toBeGreaterThanOrEqual(1);
    expect(usageBody.agentBreakdown.Auditor.redactedFieldCount).toBeGreaterThan(0);

    const latestExec = usageBody.recentExecutions[0];
    expect(latestExec.usedByok).toBe(true);
    expect(latestExec.creditsCharged).toBe(0);
    expect(latestExec.redactedFieldCount).toBeGreaterThan(0);
  });
});
