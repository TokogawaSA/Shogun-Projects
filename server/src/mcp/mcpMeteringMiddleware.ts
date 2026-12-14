import type { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/db.js';
import { withPopiaRlsTx } from '../utils/popiaTenantRls.js';
import { enqueueEmailJob } from '../queues/index.js';
import {
  VAULT_VERSION_PREFIX,
  encryptVaultString,
  decryptVaultString,
} from '../infra/aes256GcmVault.js';

export type ByokProvider = 'OPENAI' | 'ANTHROPIC';
export type McpAgentActor = 'Copilot' | 'Sentinel' | 'Worker' | 'Auditor';

export const DEFAULT_MONTHLY_AI_CREDITS = 1500;

// ============================================================================
// 1. AES-256-GCM BYOK API KEY VAULT (Delegated to Unified HKDF/SHA-256 Vault)
// ============================================================================

export function encryptByokApiKey(plainApiKey: string, overrideSecret?: string): string {
  const trimmed = plainApiKey.trim();
  if (!trimmed) {
    throw new Error('BYOK API key cannot be empty.');
  }
  return encryptVaultString('mcp_byok', trimmed, overrideSecret);
}

export function decryptByokApiKey(encryptedPayload: string, overrideSecret?: string): string {
  return decryptVaultString('mcp_byok', encryptedPayload, overrideSecret);
}

export function maskByokApiKey(plainOrEncrypted: string | null | undefined): string | null {
  if (!plainOrEncrypted) return null;
  let plain = plainOrEncrypted;
  if (plainOrEncrypted.startsWith(`${VAULT_VERSION_PREFIX}:`)) {
    try {
      plain = decryptByokApiKey(plainOrEncrypted);
    } catch {
      return '••••••••';
    }
  }
  if (plain.length <= 8) return '••••••••';
  return `${plain.slice(0, 5)}••••••••${plain.slice(-4)}`;
}

// ============================================================================
// 2. BILLING PERIOD & TENANT AI QUOTA MANAGEMENT
// ============================================================================

function computeCurrentBillingWindow(referenceDate = new Date()): {
  billingPeriodStart: Date;
  billingPeriodEnd: Date;
} {
  const start = new Date(
    Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth(), 1, 0, 0, 0, 0)
  );
  const end = new Date(
    Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth() + 1, 1, 0, 0, 0, 0)
  );
  return { billingPeriodStart: start, billingPeriodEnd: end };
}

export async function getOrInitTenantAiQuota(tenantId: string) {
  const now = new Date();
  return withPopiaRlsTx(tenantId, async (tx, tenantUuid) => {
    const existing = await tx.tenantAiQuota.findUnique({
      where: { tenantId: tenantUuid },
    });

    if (!existing) {
      const { billingPeriodStart, billingPeriodEnd } = computeCurrentBillingWindow(now);
      return tx.tenantAiQuota.create({
        data: {
          tenantId: tenantUuid,
          billingPeriodStart,
          billingPeriodEnd,
          monthlyCreditsIncluded: DEFAULT_MONTHLY_AI_CREDITS,
          creditsUsed: 0,
          topUpCreditsBalance: 0,
          byokEnabled: false,
          byokProvider: null,
          encryptedByokApiKey: null,
          alert80PercentSent: false,
        },
      });
    }

    // Automatically roll over expired monthly billing period
    if (now >= existing.billingPeriodEnd) {
      const { billingPeriodStart, billingPeriodEnd } = computeCurrentBillingWindow(now);
      return tx.tenantAiQuota.update({
        where: { tenantId: tenantUuid },
        data: {
          billingPeriodStart,
          billingPeriodEnd,
          creditsUsed: 0,
          alert80PercentSent: false,
        },
      });
    }

    return existing;
  });
}

// ============================================================================
// 3. PRE-FLIGHT QUOTA MIDDLEWARE (HTTP 402 PAYMENT REQUIRED)
// ============================================================================

export interface McpRequestQuotaContext {
  tenantId: string;
  tenantUuid: string;
  usedByok: boolean;
  byokProvider: ByokProvider | null;
  monthlyCreditsIncluded: number;
  creditsUsed: number;
  topUpCreditsBalance: number;
  startedAtMs: number;
}

declare global {
  namespace Express {
    interface Request {
      mcpQuotaContext?: McpRequestQuotaContext;
    }
  }
}

/**
 * Pre-Flight AI Credit & BYOK Guard Middleware.
 * Runs BEFORE `piiRedactor` or any LLM tool execution.
 * Returns HTTP 402 Payment Required when `byokEnabled === false` AND
 * `creditsUsed >= monthlyCreditsIncluded + topUpCreditsBalance`.
 */
export async function mcpQuotaPreFlightMiddleware(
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

    const quota = await getOrInitTenantAiQuota(tenantId);
    const totalAvailablePool = quota.monthlyCreditsIncluded + quota.topUpCreditsBalance;
    const hasCreditsRemaining = quota.creditsUsed < totalAvailablePool;

    if (!quota.byokEnabled && !hasCreditsRemaining) {
      res.status(402).json({
        error:
          'Payment Required: Monthly workspace AI credits are exhausted. Purchase top-up credits or configure Bring-Your-Own-Key (BYOK) in Settings > AI Governance.',
        code: 'MCP_AI_CREDITS_EXHAUSTED',
        quota: {
          monthlyCreditsIncluded: quota.monthlyCreditsIncluded,
          creditsUsed: quota.creditsUsed,
          topUpCreditsBalance: quota.topUpCreditsBalance,
          remainingCredits: 0,
          billingPeriodStart: quota.billingPeriodStart.toISOString(),
          billingPeriodEnd: quota.billingPeriodEnd.toISOString(),
          byokEnabled: false,
        },
      });
      return;
    }

    req.mcpQuotaContext = {
      tenantId,
      tenantUuid: quota.tenantId,
      usedByok: quota.byokEnabled,
      byokProvider: (quota.byokProvider as ByokProvider | null) ?? null,
      monthlyCreditsIncluded: quota.monthlyCreditsIncluded,
      creditsUsed: quota.creditsUsed,
      topUpCreditsBalance: quota.topUpCreditsBalance,
      startedAtMs: Date.now(),
    };

    next();
  } catch (err: any) {
    res.status(500).json({
      error: 'Failed to evaluate workspace AI credit quota.',
      ...(process.env.NODE_ENV === 'development' ? { details: err.message } : {}),
    });
  }
}

// ============================================================================
// 4. POST-FLIGHT METERING, LEDGER & 80% THRESHOLD ADMIN ALERT
// ============================================================================

export function estimateTokenCount(payload: unknown): number {
  const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload ?? '');
  return Math.max(1, Math.ceil(serialized.length / 4));
}

export function calculateCreditsForTokens(promptTokens: number, completionTokens: number): number {
  const total = Math.max(0, promptTokens) + Math.max(0, completionTokens);
  return Math.max(1, Math.ceil(total / 500));
}

export interface RecordMcpExecutionParams {
  tenantId: string;
  userId?: string | null;
  agentActor: McpAgentActor;
  toolName: string;
  promptTokens: number;
  completionTokens: number;
  creditsCharged?: number;
  usedByok: boolean;
  redactedFieldCount: number;
  latencyMs: number;
}

/**
 * Post-Flight Metering:
 * 1. Logs execution telemetry to `mcp_execution_ledger` under RLS.
 * 2. Atomically increments `creditsUsed` (and decrements `topUpCreditsBalance` when monthly included pool is exceeded).
 * 3. Triggers an 80% threshold alert email to `isTenantAdmin: true` users once per billing period.
 */
export async function recordMcpExecutionAndMeterCredits(params: RecordMcpExecutionParams) {
  const creditsToCharge = params.usedByok
    ? 0
    : params.creditsCharged ??
      calculateCreditsForTokens(params.promptTokens, params.completionTokens);

  const { ledgerEntry, shouldNotify80Percent, updatedQuota } = await withPopiaRlsTx(
    params.tenantId,
    async (tx, tenantUuid) => {
      const ledger = await tx.mcpExecutionLedger.create({
        data: {
          tenantId: tenantUuid,
          userId: params.userId ?? null,
          agentActor: params.agentActor,
          toolName: params.toolName,
          promptTokens: Math.max(0, Math.round(params.promptTokens)),
          completionTokens: Math.max(0, Math.round(params.completionTokens)),
          creditsCharged: creditsToCharge,
          usedByok: params.usedByok,
          redactedFieldCount: Math.max(0, Math.round(params.redactedFieldCount)),
          latencyMs: Math.max(0, Math.round(params.latencyMs)),
        },
      });

      const currentQuota = await tx.tenantAiQuota.findUnique({
        where: { tenantId: tenantUuid },
      });

      if (!currentQuota) {
        return {
          ledgerEntry: ledger,
          shouldNotify80Percent: false,
          updatedQuota: null,
        };
      }

      if (params.usedByok || creditsToCharge <= 0) {
        return {
          ledgerEntry: ledger,
          shouldNotify80Percent: false,
          updatedQuota: currentQuota,
        };
      }

      const prevUsed = currentQuota.creditsUsed;
      const nextUsed = prevUsed + creditsToCharge;

      // Deduct overflow beyond monthlyCreditsIncluded from topUpCreditsBalance
      const prevOverflow = Math.max(0, prevUsed - currentQuota.monthlyCreditsIncluded);
      const nextOverflow = Math.max(0, nextUsed - currentQuota.monthlyCreditsIncluded);
      const topUpDelta = Math.max(0, nextOverflow - prevOverflow);
      const nextTopUpBalance = Math.max(0, currentQuota.topUpCreditsBalance - topUpDelta);

      const threshold80 = Math.floor(currentQuota.monthlyCreditsIncluded * 0.8);
      const crossed80 = !currentQuota.alert80PercentSent && nextUsed >= threshold80;

      const updated = await tx.tenantAiQuota.update({
        where: { tenantId: tenantUuid },
        data: {
          creditsUsed: { increment: creditsToCharge },
          ...(topUpDelta > 0 ? { topUpCreditsBalance: nextTopUpBalance } : {}),
          ...(crossed80 ? { alert80PercentSent: true } : {}),
        },
      });

      return {
        ledgerEntry: ledger,
        shouldNotify80Percent: crossed80,
        updatedQuota: updated,
      };
    }
  );

  // Dispatch non-blocking 80% threshold warning email to all Tenant Admins
  if (shouldNotify80Percent && updatedQuota) {
    try {
      const admins = await prisma.user.findMany({
        where: { tenantId: params.tenantId, isTenantAdmin: true },
        select: { email: true, displayName: true },
      });

      const pct = Math.round(
        (updatedQuota.creditsUsed / Math.max(1, updatedQuota.monthlyCreditsIncluded)) * 100
      );

      for (const admin of admins) {
        if (!admin.email) continue;
        await enqueueEmailJob({
          tenantId: params.tenantId,
          to: admin.email,
          subject: `[Shogun AI Quota Alert] Workspace has reached ${pct}% of monthly AI credits`,
          bodyText: `Hello ${admin.displayName || 'Administrator'},\n\nYour workspace has consumed ${updatedQuota.creditsUsed} of ${updatedQuota.monthlyCreditsIncluded} included monthly AI credits (${pct}%). Remaining top-up balance: ${updatedQuota.topUpCreditsBalance} credits.\n\nTo avoid HTTP 402 interruptions to Copilot and autonomous MCP agents (Sentinel, Worker, Auditor), please add top-up credits or configure Bring-Your-Own-Key (BYOK) under Settings > AI Governance.`,
        });
      }
    } catch {
      // Never fail an MCP response due to notification queue unavailability
    }
  }

  return { ledgerEntry, updatedQuota, alert80PercentTriggered: shouldNotify80Percent };
}
