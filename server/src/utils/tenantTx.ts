import { Prisma } from '@prisma/client';
import { prisma } from '../config/db.js';
import { BoundedTtlMap } from '../infra/boundedTtlMap.js';
import {
  toTenantUuid,
  resolveCachedCanonicalTenantId,
  UUID_REGEX,
} from './popiaTenantRls.js';

export type TenantTransactionCallback<T> = (
  tx: Prisma.TransactionClient,
  tenantId: string
) => Promise<T>;

// Short-lived cache of verified Tenant IDs to avoid redundant round-trips on hot paths
const verifiedTenantCache = new BoundedTtlMap<string, string>({
  maxSize: 2000,
  defaultTtlMs: 30_000,
});

/**
 * Execute database operations inside an isolated Prisma transaction.
 * Binds BOTH `app.current_tenant_id` (canonical CUID/UUID) AND `app.current_tenant_uuid` (RFC-4122 UUIDv5)
 * in a single statement so CUID tables and `@db.Uuid` tables work seamlessly inside one RLS transaction.
 */
export async function withTenantTx<T>(
  tenantId: string,
  callback: TenantTransactionCallback<T>,
  options?: {
    maxWait?: number;
    timeout?: number;
    isolationLevel?: Prisma.TransactionIsolationLevel;
    enforceRlsRole?: boolean;
  }
): Promise<T> {
  const rawInput = (tenantId || '').trim();
  if (!rawInput) {
    throw new Error('Tenant ID is required for multi-tenant database operations.');
  }

  const enforceRole = options?.enforceRlsRole !== false;

  return prisma.$transaction(
    async (tx) => {
      // 1. Resolve canonical Tenant.id (handles direct CUID/UUID as well as UUIDv5 from @db.Uuid tables)
      let canonicalTenantId = verifiedTenantCache.get(rawInput) || resolveCachedCanonicalTenantId(rawInput);

      if (!canonicalTenantId) {
        const directMatch = await tx.tenant.findUnique({
          where: { id: rawInput },
          select: { id: true },
        });

        if (directMatch) {
          canonicalTenantId = directMatch.id;
        } else if (UUID_REGEX.test(rawInput)) {
          // Reverse-lookup CUID tenant whose deterministic UUIDv5 matches rawInput
          const normalizedUuid = rawInput.toLowerCase();
          const allTenants = await tx.tenant.findMany({ select: { id: true } });
          for (const t of allTenants) {
            if (toTenantUuid(t.id) === normalizedUuid) {
              canonicalTenantId = t.id;
              break;
            }
          }
        }
      }

      if (!canonicalTenantId) {
        throw new Error(`Tenant with ID "${rawInput}" does not exist.`);
      }

      verifiedTenantCache.set(rawInput, canonicalTenantId);
      verifiedTenantCache.set(canonicalTenantId, canonicalTenantId);
      const tenantUuid = toTenantUuid(canonicalTenantId);

      // 2. Bind both canonical tenant ID and UUIDv5 into PostgreSQL session in a single round-trip
      try {
        await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${canonicalTenantId}, true), set_config('app.current_tenant_uuid', ${tenantUuid}, true)`;
      } catch (err: any) {
        if (process.env.NODE_ENV === 'production') {
          throw new Error(
            `[FATAL RLS EXCEPTION] Failed to bind tenant RLS session context for tenant "${canonicalTenantId}": ${err?.message || err}`
          );
        }
        // Non-PostgreSQL or mock transaction environment fallback in dev/test
      }

      // 3. Enforce non-superuser RLS role so FORCE ROW LEVEL SECURITY applies even when pool connects as superuser
      if (enforceRole) {
        try {
          await tx.$executeRawUnsafe('SET LOCAL ROLE shogun_rls_enforced');
        } catch {
          // Managed cloud DB roles without SET ROLE privilege still enforce FORCE RLS natively
        }
      }

      return callback(tx, canonicalTenantId);
    },
    {
      maxWait: options?.maxWait ?? 5000,
      timeout: options?.timeout ?? 15000,
      isolationLevel: options?.isolationLevel ?? Prisma.TransactionIsolationLevel.ReadCommitted,
    }
  );
}

export default withTenantTx;
