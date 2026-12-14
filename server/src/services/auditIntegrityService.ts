import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { withTenantTx } from '../utils/tenantTx.js';
import { toTenantUuid, withPopiaRlsTx } from '../utils/popiaTenantRls.js';

export const AUDIT_GENESIS_HASH = 'GENESIS';

/**
 * Deterministic canonical JSON serialization that recursively sorts object keys.
 * Ensures identical SHA-256 digests before and after PostgreSQL JSONB round-trips
 * (since PostgreSQL JSONB reorders object keys internally).
 */
export function canonicalJsonStringify(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (value instanceof Date) {
    return JSON.stringify(value.toISOString());
  }
  if (Array.isArray(value)) {
    return '[' + value.map((item) => canonicalJsonStringify(item)).join(',') + ']';
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const sortedKeys = Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort();
    const pairs = sortedKeys.map(
      (k) => `${JSON.stringify(k)}:${canonicalJsonStringify(obj[k])}`
    );
    return '{' + pairs.join(',') + '}';
  }
  return JSON.stringify(value);
}

export interface AuditHashInput {
  previousRowHash: string | null | undefined;
  tenantId: string;
  actorUserId: string | null | undefined;
  action: string;
  entityType: string;
  entityId: string;
  payload: unknown;
  createdAt: Date;
}

/**
 * Compute deterministic 64-char hex SHA-256 hash chaining this audit row to its predecessor:
 * SHA256(previousRowHash + tenantId + actorUserId + action + entityType + entityId + canonicalJson(payload) + createdAt.toISOString())
 */
export function computeAuditRowHash(input: AuditHashInput): string {
  const prev = input.previousRowHash || AUDIT_GENESIS_HASH;
  const actor = input.actorUserId ?? '';
  const payloadStr = canonicalJsonStringify(input.payload);
  const timestampIso = input.createdAt.toISOString();

  const preimage =
    prev +
    input.tenantId +
    actor +
    input.action +
    input.entityType +
    input.entityId +
    payloadStr +
    timestampIso;

  return crypto.createHash('sha256').update(preimage, 'utf8').digest('hex');
}

export interface CreatePopiaAuditLogInput {
  tenantId: string;
  actorUserId?: string | null;
  actorAgent?: string;
  action: string;
  entityType: string;
  entityId: string;
  fieldsAccessed: Prisma.InputJsonValue;
  ipAddress?: string | null;
  createdAt?: Date;
}

/**
 * Append a cryptographically hash-chained record to `popia_audit_logs` inside an
 * active RLS transaction (`tx`). Acquires a per-tenant transaction advisory lock
 * so concurrent writes never fork the chain.
 */
export async function insertChainedPopiaAuditLog(
  tx: Prisma.TransactionClient,
  input: CreatePopiaAuditLogInput
) {
  const tenantUuid = toTenantUuid(input.tenantId);

  try {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`audit_chain:popia:${tenantUuid}`}))`;
  } catch {
    // Fallback for non-PostgreSQL mock clients
  }

  const latest = await tx.popiaAuditLog.findFirst({
    where: { tenantId: tenantUuid },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { rowHash: true },
  });

  const previousRowHash = latest?.rowHash ?? null;
  const createdAt = input.createdAt ?? new Date();

  const rowHash = computeAuditRowHash({
    previousRowHash: previousRowHash ?? AUDIT_GENESIS_HASH,
    tenantId: tenantUuid,
    actorUserId: input.actorUserId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    payload: input.fieldsAccessed,
    createdAt,
  });

  return tx.popiaAuditLog.create({
    data: {
      tenantId: tenantUuid,
      actorUserId: input.actorUserId ?? null,
      actorAgent: input.actorAgent ?? 'human',
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      fieldsAccessed: input.fieldsAccessed,
      ipAddress: input.ipAddress ?? null,
      rowHash,
      previousRowHash,
      createdAt,
    },
  });
}

export interface CreateAuditTrailEntryInput {
  tenantId: string;
  entityType: string;
  entityId: string;
  action: string;
  performedBy: string;
  description?: string | null;
  previousState?: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | null;
  newState?: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | null;
  timestamp?: Date;
}

function buildSystemAuditPayload(input: {
  description?: string | null;
  previousState?: unknown;
  newState?: unknown;
}) {
  return {
    description: input.description ?? null,
    previousState: input.previousState ?? null,
    newState: input.newState ?? null,
  };
}

/**
 * Append a cryptographically hash-chained record to `system_audit_trail` (`AuditTrailEntry`)
 * inside an active tenant transaction (`tx`).
 */
export async function insertChainedAuditTrailEntry(
  tx: Prisma.TransactionClient,
  input: CreateAuditTrailEntryInput
) {
  try {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`audit_chain:system:${input.tenantId}`}))`;
  } catch {
    // Fallback for non-PostgreSQL mock clients
  }

  const latest = await tx.auditTrailEntry.findFirst({
    where: { tenantId: input.tenantId },
    orderBy: [{ timestamp: 'desc' }, { id: 'desc' }],
    select: { rowHash: true },
  });

  const previousRowHash = latest?.rowHash ?? null;
  const timestamp = input.timestamp ?? new Date();
  const payload = buildSystemAuditPayload({
    description: input.description,
    previousState: input.previousState,
    newState: input.newState,
  });

  const rowHash = computeAuditRowHash({
    previousRowHash: previousRowHash ?? AUDIT_GENESIS_HASH,
    tenantId: input.tenantId,
    actorUserId: input.performedBy,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    payload,
    createdAt: timestamp,
  });

  return tx.auditTrailEntry.create({
    data: {
      tenantId: input.tenantId,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      performedBy: input.performedBy,
      description: input.description ?? null,
      previousState:
        input.previousState === null || input.previousState === undefined
          ? Prisma.DbNull
          : input.previousState,
      newState:
        input.newState === null || input.newState === undefined
          ? Prisma.DbNull
          : input.newState,
      rowHash,
      previousRowHash,
      timestamp,
    },
  });
}

export interface BrokenAuditLink {
  id: string;
  timestamp: string;
  reason: 'PREVIOUS_HASH_MISMATCH' | 'ROW_HASH_MISMATCH';
  expectedPreviousHash?: string | null;
  actualPreviousHash?: string | null;
  expectedRowHash?: string;
  actualRowHash?: string;
}

export interface AuditChainVerificationResult {
  valid: boolean;
  tenantId: string;
  table: 'popia_audit_logs' | 'system_audit_trail';
  checkedCount: number;
  fromDate: string | null;
  toDate: string | null;
  firstRowHash: string | null;
  lastRowHash: string | null;
  brokenLinks: BrokenAuditLink[];
  verifiedAt: string;
}

/**
 * Verify the cryptographic SHA-256 hash chain for `popia_audit_logs` within `[fromDate, toDate]`.
 * Validates both sequential `previousRowHash` links and each row's recomputed `rowHash`.
 */
export async function verifyAuditChain(
  tenantId: string,
  fromDate?: Date | string | null,
  toDate?: Date | string | null
): Promise<AuditChainVerificationResult> {
  const from = fromDate ? new Date(fromDate) : null;
  const to = toDate ? new Date(toDate) : null;

  if (from && Number.isNaN(from.getTime())) {
    throw new Error('Invalid fromDate parameter.');
  }
  if (to && Number.isNaN(to.getTime())) {
    throw new Error('Invalid toDate parameter.');
  }

  return withPopiaRlsTx(tenantId, async (tx, tenantUuid) => {
    const createdAtFilter: Prisma.DateTimeFilter = {};
    if (from) createdAtFilter.gte = from;
    if (to) createdAtFilter.lte = to;

    const rows = await tx.popiaAuditLog.findMany({
      where: {
        tenantId: tenantUuid,
        ...(from || to ? { createdAt: createdAtFilter } : {}),
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    let expectedPreviousHash: string | null = null;
    if (from && rows.length > 0) {
      const prior = await tx.popiaAuditLog.findFirst({
        where: {
          tenantId: tenantUuid,
          createdAt: { lt: from },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { rowHash: true },
      });
      expectedPreviousHash = prior?.rowHash ?? null;
    }

    const brokenLinks: BrokenAuditLink[] = [];

    for (const row of rows) {
      const actualPrev = row.previousRowHash ?? null;
      if (actualPrev !== expectedPreviousHash) {
        brokenLinks.push({
          id: row.id,
          timestamp: row.createdAt.toISOString(),
          reason: 'PREVIOUS_HASH_MISMATCH',
          expectedPreviousHash,
          actualPreviousHash: actualPrev,
        });
      }

      const recomputedHash = computeAuditRowHash({
        previousRowHash: actualPrev ?? AUDIT_GENESIS_HASH,
        tenantId: row.tenantId,
        actorUserId: row.actorUserId,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        payload: row.fieldsAccessed,
        createdAt: row.createdAt,
      });

      if (recomputedHash !== row.rowHash) {
        brokenLinks.push({
          id: row.id,
          timestamp: row.createdAt.toISOString(),
          reason: 'ROW_HASH_MISMATCH',
          expectedRowHash: recomputedHash,
          actualRowHash: row.rowHash,
        });
      }

      expectedPreviousHash = row.rowHash;
    }

    return {
      valid: brokenLinks.length === 0,
      tenantId: tenantUuid,
      table: 'popia_audit_logs',
      checkedCount: rows.length,
      fromDate: from ? from.toISOString() : null,
      toDate: to ? to.toISOString() : null,
      firstRowHash: rows.length > 0 ? rows[0].rowHash : null,
      lastRowHash: rows.length > 0 ? rows[rows.length - 1].rowHash : null,
      brokenLinks,
      verifiedAt: new Date().toISOString(),
    };
  });
}

/**
 * Verify the cryptographic SHA-256 hash chain for `system_audit_trail` (`AuditTrailEntry`)
 * within `[fromDate, toDate]`.
 */
export async function verifySystemAuditTrailChain(
  tenantId: string,
  fromDate?: Date | string | null,
  toDate?: Date | string | null
): Promise<AuditChainVerificationResult> {
  const from = fromDate ? new Date(fromDate) : null;
  const to = toDate ? new Date(toDate) : null;

  if (from && Number.isNaN(from.getTime())) {
    throw new Error('Invalid fromDate parameter.');
  }
  if (to && Number.isNaN(to.getTime())) {
    throw new Error('Invalid toDate parameter.');
  }

  return withTenantTx(tenantId, async (tx) => {
    const timestampFilter: Prisma.DateTimeFilter = {};
    if (from) timestampFilter.gte = from;
    if (to) timestampFilter.lte = to;

    const rows = await tx.auditTrailEntry.findMany({
      where: {
        tenantId,
        ...(from || to ? { timestamp: timestampFilter } : {}),
      },
      orderBy: [{ timestamp: 'asc' }, { id: 'asc' }],
    });

    let expectedPreviousHash: string | null = null;
    if (from && rows.length > 0) {
      const prior = await tx.auditTrailEntry.findFirst({
        where: {
          tenantId,
          timestamp: { lt: from },
        },
        orderBy: [{ timestamp: 'desc' }, { id: 'desc' }],
        select: { rowHash: true },
      });
      expectedPreviousHash = prior?.rowHash ?? null;
    }

    const brokenLinks: BrokenAuditLink[] = [];

    for (const row of rows) {
      const actualPrev = row.previousRowHash ?? null;
      if (actualPrev !== expectedPreviousHash) {
        brokenLinks.push({
          id: row.id,
          timestamp: row.timestamp.toISOString(),
          reason: 'PREVIOUS_HASH_MISMATCH',
          expectedPreviousHash,
          actualPreviousHash: actualPrev,
        });
      }

      const recomputedHash = computeAuditRowHash({
        previousRowHash: actualPrev ?? AUDIT_GENESIS_HASH,
        tenantId: row.tenantId,
        actorUserId: row.performedBy,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        payload: buildSystemAuditPayload({
          description: row.description,
          previousState: row.previousState,
          newState: row.newState,
        }),
        createdAt: row.timestamp,
      });

      if (recomputedHash !== row.rowHash) {
        brokenLinks.push({
          id: row.id,
          timestamp: row.timestamp.toISOString(),
          reason: 'ROW_HASH_MISMATCH',
          expectedRowHash: recomputedHash,
          actualRowHash: row.rowHash,
        });
      }

      expectedPreviousHash = row.rowHash;
    }

    return {
      valid: brokenLinks.length === 0,
      tenantId,
      table: 'system_audit_trail',
      checkedCount: rows.length,
      fromDate: from ? from.toISOString() : null,
      toDate: to ? to.toISOString() : null,
      firstRowHash: rows.length > 0 ? rows[0].rowHash : null,
      lastRowHash: rows.length > 0 ? rows[rows.length - 1].rowHash : null,
      brokenLinks,
      verifiedAt: new Date().toISOString(),
    };
  });
}
