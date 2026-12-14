import crypto from 'node:crypto';
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  summarizeAccountContext,
  generateTasksFromMeetingNotes,
} from '../mcp/crmTools.js';
import { piiRedactor } from '../mcp/piiRedactor.js';
import { isOffshoreAiProcessingAllowed } from '../utils/tenantConfig.js';
import {
  appendPopiaAuditLog,
  type PopiaActorAgent,
} from '../services/popiaDsrService.js';
import { requireTenantAdmin } from '../middleware/auth.js';
import { withPopiaRlsTx } from '../utils/popiaTenantRls.js';
import {
  mcpRateLimiterMiddleware,
  MCP_RATE_LIMIT_BURST_CAPACITY,
  MCP_RATE_LIMIT_REFILL_PER_MINUTE,
} from '../mcp/mcpRateLimiter.js';
import {
  encryptByokApiKey,
  estimateTokenCount,
  getOrInitTenantAiQuota,
  maskByokApiKey,
  mcpQuotaPreFlightMiddleware,
  recordMcpExecutionAndMeterCredits,
  type ByokProvider,
  type McpAgentActor,
} from '../mcp/mcpMeteringMiddleware.js';

export const mcpRouter = Router();

const ALLOWED_LEDGER_AGENTS = new Set<McpAgentActor>(['Copilot', 'Sentinel', 'Worker', 'Auditor']);

function resolveMcpAgentActor(req: Request, fallback: McpAgentActor): McpAgentActor {
  const rawAgent =
    (typeof req.headers['x-mcp-agent'] === 'string' ? req.headers['x-mcp-agent'] : '') ||
    (typeof req.body?.actorAgent === 'string' ? req.body.actorAgent : '');
  const trimmed = rawAgent.trim() as McpAgentActor;
  if (ALLOWED_LEDGER_AGENTS.has(trimmed)) {
    return trimmed;
  }
  return fallback;
}

function toPopiaActorAgent(actor: McpAgentActor): PopiaActorAgent {
  if (actor === 'Copilot') return 'human';
  return actor;
}

function resolveClientIp(req: Request): string | null {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || null;
}

// ============================================================================
// 1. TENANT ADMIN AI GOVERNANCE ENDPOINTS (Accessible even when credits = 0)
// ============================================================================

const updateByokSchema = z.object({
  byokEnabled: z.boolean(),
  byokProvider: z.enum(['OPENAI', 'ANTHROPIC']).nullable().optional(),
  apiKey: z.string().trim().min(8).max(512).optional(),
  clearApiKey: z.boolean().optional(),
});

/**
 * GET /api/v1/mcp/usage (and /api/mcp/usage)
 * Restricted to Tenant Administrators (`isTenantAdmin: true`).
 * Returns monthly credit quota, agent breakdown (Copilot/Sentinel/Worker/Auditor),
 * BYOK status (with masked key), and recent ledger entries.
 */
mcpRouter.get('/usage', requireTenantAdmin, async (req: Request, res: Response) => {
  try {
    const tenantId = (req.user || req.tenantContext)!.tenantId;
    const quota = await getOrInitTenantAiQuota(tenantId);

    const { ledgerRows, agentBreakdown } = await withPopiaRlsTx(
      tenantId,
      async (tx, tenantUuid) => {
        const periodRows = await tx.mcpExecutionLedger.findMany({
          where: {
            tenantId: tenantUuid,
            createdAt: {
              gte: quota.billingPeriodStart,
              lt: quota.billingPeriodEnd,
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 250,
        });

        const breakdown: Record<
          McpAgentActor,
          {
            executions: number;
            creditsCharged: number;
            promptTokens: number;
            completionTokens: number;
            redactedFieldCount: number;
          }
        > = {
          Copilot: {
            executions: 0,
            creditsCharged: 0,
            promptTokens: 0,
            completionTokens: 0,
            redactedFieldCount: 0,
          },
          Sentinel: {
            executions: 0,
            creditsCharged: 0,
            promptTokens: 0,
            completionTokens: 0,
            redactedFieldCount: 0,
          },
          Worker: {
            executions: 0,
            creditsCharged: 0,
            promptTokens: 0,
            completionTokens: 0,
            redactedFieldCount: 0,
          },
          Auditor: {
            executions: 0,
            creditsCharged: 0,
            promptTokens: 0,
            completionTokens: 0,
            redactedFieldCount: 0,
          },
        };

        for (const row of periodRows) {
          const key: McpAgentActor = ALLOWED_LEDGER_AGENTS.has(row.agentActor as McpAgentActor)
            ? (row.agentActor as McpAgentActor)
            : 'Copilot';
          breakdown[key].executions += 1;
          breakdown[key].creditsCharged += row.creditsCharged;
          breakdown[key].promptTokens += row.promptTokens;
          breakdown[key].completionTokens += row.completionTokens;
          breakdown[key].redactedFieldCount += row.redactedFieldCount;
        }

        return {
          ledgerRows: periodRows.slice(0, 25),
          agentBreakdown: breakdown,
        };
      }
    );

    const totalPool = quota.monthlyCreditsIncluded + quota.topUpCreditsBalance;
    const remainingCredits = Math.max(0, totalPool - quota.creditsUsed);
    const utilizationPercent = Math.min(
      100,
      Math.round((quota.creditsUsed / Math.max(1, quota.monthlyCreditsIncluded)) * 100)
    );

    res.json({
      quota: {
        id: quota.id,
        tenantId: quota.tenantId,
        billingPeriodStart: quota.billingPeriodStart.toISOString(),
        billingPeriodEnd: quota.billingPeriodEnd.toISOString(),
        monthlyCreditsIncluded: quota.monthlyCreditsIncluded,
        creditsUsed: quota.creditsUsed,
        topUpCreditsBalance: quota.topUpCreditsBalance,
        remainingCredits,
        utilizationPercent,
        alert80PercentSent: quota.alert80PercentSent,
      },
      byok: {
        byokEnabled: quota.byokEnabled,
        byokProvider: quota.byokProvider as ByokProvider | null,
        hasEncryptedKey: Boolean(quota.encryptedByokApiKey),
        maskedApiKey: maskByokApiKey(quota.encryptedByokApiKey),
      },
      rateLimits: {
        burstCapacity: MCP_RATE_LIMIT_BURST_CAPACITY,
        refillRatePerMinute: MCP_RATE_LIMIT_REFILL_PER_MINUTE,
      },
      agentBreakdown,
      recentExecutions: ledgerRows,
    });
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to load MCP AI usage and credit telemetry.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
});

/**
 * PUT /api/v1/mcp/byok (and /api/mcp/byok)
 * Restricted to Tenant Administrators (`isTenantAdmin: true`).
 * Configures Bring-Your-Own-Key (BYOK) provider & AES-256-GCM encrypted API key.
 * Note: POPIA Section 72 `piiRedactor.sanitize()` remains unconditionally active even when BYOK is enabled.
 */
mcpRouter.put('/byok', requireTenantAdmin, async (req: Request, res: Response) => {
  try {
    const parsed = updateByokSchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid BYOK configuration payload.',
        details: parsed.error.flatten(),
      });
      return;
    }

    const tenantId = (req.user || req.tenantContext)!.tenantId;
    const current = await getOrInitTenantAiQuota(tenantId);

    const { byokEnabled, byokProvider, apiKey, clearApiKey } = parsed.data;
    const nextProvider =
      byokProvider !== undefined ? byokProvider : (current.byokProvider as ByokProvider | null);
    let nextEncryptedKey = current.encryptedByokApiKey;

    if (clearApiKey) {
      nextEncryptedKey = null;
    } else if (apiKey) {
      nextEncryptedKey = encryptByokApiKey(apiKey);
    }

    if (byokEnabled) {
      if (!nextProvider) {
        res.status(400).json({
          error: 'byokProvider ("OPENAI" or "ANTHROPIC") is required when enabling BYOK.',
        });
        return;
      }
      if (!nextEncryptedKey) {
        res.status(400).json({
          error: 'An API key must be supplied or already stored before enabling BYOK.',
        });
        return;
      }
    }

    const updated = await withPopiaRlsTx(tenantId, async (tx, tenantUuid) => {
      return tx.tenantAiQuota.update({
        where: { tenantId: tenantUuid },
        data: {
          byokEnabled,
          byokProvider: nextProvider,
          encryptedByokApiKey: nextEncryptedKey,
        },
      });
    });

    await appendPopiaAuditLog({
      tenantId,
      actorUserId: (req.user || req.tenantContext)?.userId ?? null,
      actorAgent: 'Auditor',
      action: 'CONSENT_CHANGE',
      entityType: 'tenant_ai_quota_byok',
      entityId: updated.id,
      fieldsAccessed: {
        byokEnabled: updated.byokEnabled,
        byokProvider: updated.byokProvider,
        apiKeyRotated: Boolean(apiKey),
        apiKeyCleared: Boolean(clearApiKey),
        popiaRedactionRemainsEnforced: true,
      },
      ipAddress: resolveClientIp(req),
    });

    res.json({
      success: true,
      byok: {
        byokEnabled: updated.byokEnabled,
        byokProvider: updated.byokProvider as ByokProvider | null,
        hasEncryptedKey: Boolean(updated.encryptedByokApiKey),
        maskedApiKey: maskByokApiKey(updated.encryptedByokApiKey),
      },
    });
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to update BYOK configuration.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
});

// ============================================================================
// 2. POPIA SECTION 72 CONSENT + TOKEN-BUCKET RATE LIMIT + CREDIT QUOTA GUARDS
// ============================================================================

/**
 * POPIA Section 72 Cross-Border AI Guard Middleware.
 * Blocks MCP AI tool invocations with `403 Forbidden` unless the tenant Information Officer
 * has explicitly enabled `allowOffshoreAiProcessing`.
 */
export async function enforceOffshoreAiConsentGuard(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenantId = (req.user || req.tenantContext)?.tenantId || req.tenantId;
    if (!tenantId) {
      res.status(401).json({ error: 'Unauthorized: Missing tenant context.' });
      return;
    }

    const allowed = await isOffshoreAiProcessingAllowed(tenantId);
    if (!allowed) {
      res.status(403).json({
        error:
          'Forbidden: Offshore LLM / MCP AI processing is disabled for this tenant under POPIA Section 72. A Tenant Information Officer must explicitly enable allowOffshoreAiProcessing.',
        code: 'POPIA_S72_OFFSHORE_AI_DISABLED',
      });
      return;
    }

    next();
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to verify POPIA Section 72 AI processing consent.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

mcpRouter.use(enforceOffshoreAiConsentGuard);
mcpRouter.use(mcpRateLimiterMiddleware());
mcpRouter.use(mcpQuotaPreFlightMiddleware);

/**
 * Wrap any MCP tool execution with:
 * 1. Unconditional inbound PII sanitization (`piiRedactor.sanitize`) — even when BYOK is enabled
 * 2. Tool execution with shared `requestId`
 * 3. Outbound response re-hydration (`piiRedactor.rehydrate`)
 * 4. Post-flight credit metering & `McpExecutionLedger` persistence (+ 80% admin warning)
 * 5. Immutable `PopiaAuditLog` recording (`action: 'READ_PII'`)
 */
async function executeGuardedMcpTool<T extends Record<string, any>>(params: {
  req: Request;
  res: Response;
  toolName: string;
  defaultAgent: McpAgentActor;
  entityType: string;
  primaryEntityId: string;
  successStatus?: number;
  invoke: (requestId: string, sanitizedBody: Record<string, any>) => Promise<T>;
}): Promise<void> {
  const { req, res, toolName, defaultAgent, entityType, primaryEntityId } = params;
  const tenantId = (req.user || req.tenantContext)!.tenantId;
  const userId = (req.user || req.tenantContext)?.userId ?? null;
  const agentActor = resolveMcpAgentActor(req, defaultAgent);
  const requestId = crypto.randomUUID();
  const startedAtMs = req.mcpQuotaContext?.startedAtMs ?? Date.now();
  const usedByok = Boolean(req.mcpQuotaContext?.usedByok);

  // 1. Unconditionally sanitize request payload before passing to LLM-backed MCP pipeline (POPIA s72)
  const inboundRedaction = await piiRedactor.sanitize(tenantId, req.body || {}, requestId);

  // 2. Run MCP tool (which also sanitizes DB-fetched CRM context under the same requestId)
  const rawResult = await params.invoke(requestId, inboundRedaction.sanitized);

  // 3. Re-hydrate any remaining placeholders locally inside SA before returning to authenticated client
  const hydratedResult = await piiRedactor.rehydrate(tenantId, rawResult, requestId);

  const processedEntityIds: string[] = Array.isArray(hydratedResult.processedEntityIds)
    ? hydratedResult.processedEntityIds
    : [primaryEntityId];

  const categories = Array.from(
    new Set([
      ...inboundRedaction.categoriesDetected,
      ...(hydratedResult.redactionMeta?.categoriesDetected || []),
    ])
  );

  const totalRedactedFields =
    inboundRedaction.redactionCount + (hydratedResult.redactionMeta?.redactionCount || 0);

  const { processedEntityIds: _internalIds, redactionMeta: _internalMeta, ...publicPayload } =
    hydratedResult;

  // 4. Post-flight token & credit metering + ledger persistence
  const promptTokens = estimateTokenCount(inboundRedaction.sanitized);
  const completionTokens = estimateTokenCount(publicPayload);
  const latencyMs = Math.max(1, Date.now() - startedAtMs);

  await recordMcpExecutionAndMeterCredits({
    tenantId,
    userId,
    agentActor,
    toolName,
    promptTokens,
    completionTokens,
    usedByok,
    redactedFieldCount: totalRedactedFields,
    latencyMs,
  });

  // 5. Record immutable POPIA PII access audit entry
  await appendPopiaAuditLog({
    tenantId,
    actorUserId: userId,
    actorAgent: toPopiaActorAgent(agentActor),
    action: 'READ_PII',
    entityType,
    entityId: primaryEntityId,
    fieldsAccessed: {
      mcpTool: toolName,
      requestId,
      processedEntityIds,
      redactionCategories: categories,
      redactionCount: totalRedactedFields,
      usedByok,
    },
    ipAddress: resolveClientIp(req),
  });

  res.status(params.successStatus ?? 200).json(publicPayload);
}

/**
 * POST /api/v1/mcp/summarize-account (and /api/mcp/summarize-account)
 */
mcpRouter.post('/summarize-account', async (req: Request, res: Response) => {
  try {
    const { accountId } = req.body || {};
    if (!accountId) {
      res.status(400).json({ error: 'accountId is required in request body.' });
      return;
    }

    const tenantId = (req.user || req.tenantContext)!.tenantId;

    await executeGuardedMcpTool({
      req,
      res,
      toolName: 'summarizeAccountContext',
      defaultAgent: 'Sentinel',
      entityType: 'account',
      primaryEntityId: String(accountId),
      invoke: (requestId) => summarizeAccountContext(tenantId, String(accountId), { requestId }),
    });
  } catch (err: any) {
    if (err.message?.includes('not found')) {
      res.status(404).json({ error: err.message });
      return;
    }
    res.status(500).json({
      error: 'Failed to summarize account context.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
});

/**
 * POST /api/v1/mcp/generate-tasks (and /api/mcp/generate-tasks)
 */
mcpRouter.post('/generate-tasks', async (req: Request, res: Response) => {
  try {
    const { accountId, meetingNotes, targetProjectId } = req.body || {};
    if (!accountId || !meetingNotes) {
      res.status(400).json({ error: 'accountId and meetingNotes are required in request body.' });
      return;
    }

    const tenantId = (req.user || req.tenantContext)!.tenantId;
    const userId = (req.user || req.tenantContext)?.userId;

    await executeGuardedMcpTool({
      req,
      res,
      toolName: 'generateTasksFromMeetingNotes',
      defaultAgent: 'Worker',
      entityType: 'account',
      primaryEntityId: String(accountId),
      successStatus: 201,
      invoke: (requestId) =>
        generateTasksFromMeetingNotes(
          tenantId,
          String(accountId),
          String(meetingNotes),
          targetProjectId ? String(targetProjectId) : undefined,
          userId,
          { requestId }
        ),
    });
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to generate tasks from meeting notes.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
});

export default mcpRouter;
