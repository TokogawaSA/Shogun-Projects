import { Worker, Job } from 'bullmq';
import { prisma } from '../config/db.js';
import { getSharedWorkerBaseRedis, getRedisClient } from '../config/redis.js';
import { QUEUE_NAMES, type WhatsAppJobPayload } from '../queues/index.js';
import { BoundedTtlMap } from '../infra/boundedTtlMap.js';
import { withTenantTx } from '../utils/tenantTx.js';
import { toTenantUuid, withPopiaRlsTx } from '../utils/popiaTenantRls.js';
import { insertChainedPopiaAuditLog } from '../services/auditIntegrityService.js';
import { broadcastToProject, broadcastToTenant } from '../socket.js';
import {
  dispatchWhatsAppApproval,
  normalizeToE164,
  type WhatsAppDeliveryStatus,
  type WhatsAppEntityType,
} from '../modules/whatsapp/whatsappService.js';

const STATUS_DEDUP_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days (Meta webhook retry window)
const localStatusDedup = new BoundedTtlMap<string, number>({
  maxSize: 5000,
  defaultTtlMs: 24 * 60 * 60 * 1000,
});
let waRedisCircuitOpenUntil = 0;

export function clearWhatsAppStatusDedupCache(): void {
  localStatusDedup.clear();
}

const STATUS_RANK: Record<WhatsAppDeliveryStatus, number> = {
  QUEUED: 0,
  SENT: 1,
  DELIVERED: 2,
  READ: 3,
  FAILED: 4,
};

function mapMetaStatus(raw: string | undefined): WhatsAppDeliveryStatus | null {
  const normalized = (raw || '').trim().toLowerCase();
  if (normalized === 'sent') return 'SENT';
  if (normalized === 'delivered') return 'DELIVERED';
  if (normalized === 'read') return 'READ';
  if (normalized === 'failed') return 'FAILED';
  return null;
}

/**
 * Deduplicate Meta delivery status updates on composite key `(waMessageId, deliveryStatus)`
 * (since Meta sends separate `sent`, `delivered`, `read` events for the same `waMessageId`
 * and retries for up to 7 days).
 */
async function claimStatusEventOnce(
  waMessageId: string,
  deliveryStatus: WhatsAppDeliveryStatus
): Promise<boolean> {
  const compositeKey = `whatsapp:status:${waMessageId}:${deliveryStatus}`;

  if (localStatusDedup.has(compositeKey)) {
    return false;
  }

  if (Date.now() >= waRedisCircuitOpenUntil) {
    try {
      const redis = getRedisClient();
      const acquired = await Promise.race([
        redis.set(compositeKey, '1', 'EX', STATUS_DEDUP_TTL_SECONDS, 'NX'),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('WA_REDIS_TIMEOUT')), 350)
        ),
      ]);
      return acquired === 'OK';
    } catch {
      waRedisCircuitOpenUntil = Date.now() + 30_000;
    }
  }

  localStatusDedup.set(compositeKey, Date.now());
  return true;
}

export interface ParsedInteractiveAction {
  verb: 'APPROVE' | 'REJECT';
  entityType: WhatsAppEntityType;
  entityId: string;
  rawActionId: string;
}

export function parseInteractiveActionId(raw: string | null | undefined): ParsedInteractiveAction | null {
  if (!raw) return null;
  const parts = raw.trim().split(':');
  if (parts.length < 3) return null;

  const verb = parts[0].toUpperCase();
  const entityType = parts[1] as WhatsAppEntityType;
  const entityId = parts.slice(2).join(':');

  if (verb !== 'APPROVE' && verb !== 'REJECT') return null;
  if (
    !['ClientChangeRequest', 'Quote', 'TaxInvoice', 'ProjectMilestone'].includes(entityType) ||
    !entityId
  ) {
    return null;
  }

  return {
    verb,
    entityType,
    entityId,
    rawActionId: raw.trim(),
  };
}

export interface ProcessWhatsAppWebhookResult {
  processedStatuses: number;
  deduplicatedStatuses: number;
  processedApprovals: number;
  idempotentApprovals: number;
}

/**
 * Core processor for inbound Meta WhatsApp Business Cloud API webhooks:
 * 1. Deduplicates delivery status updates on `(waMessageId, deliveryStatus)` composite key.
 * 2. Resolves inbound `button_reply` senders by `bsuid` or `from` (`wa_id`) phone number,
 *    transitions `ClientChangeRequest` -> `'APPROVED'` or `Quote` -> `'ACCEPTED'` inside `withTenantTx`,
 *    writes tamper-evident `PopiaAuditLog`, and emits `portal:approval_updated` via Socket.io.
 */
export async function processWhatsAppWebhookPayload(
  rawPayload: Record<string, any>
): Promise<ProcessWhatsAppWebhookResult> {
  const result: ProcessWhatsAppWebhookResult = {
    processedStatuses: 0,
    deduplicatedStatuses: 0,
    processedApprovals: 0,
    idempotentApprovals: 0,
  };

  const entries = Array.isArray(rawPayload?.entry) ? rawPayload.entry : [];

  for (const entry of entries) {
    const changes = Array.isArray(entry?.changes) ? entry.changes : [];
    for (const change of changes) {
      const value = change?.value || {};

      // 1. Process Delivery Status Updates (sent / delivered / read / failed)
      const statuses = Array.isArray(value?.statuses) ? value.statuses : [];
      for (const st of statuses) {
        const waMessageId = String(st?.id || '').trim();
        const deliveryStatus = mapMetaStatus(st?.status);
        if (!waMessageId || !deliveryStatus) continue;

        const isNew = await claimStatusEventOnce(waMessageId, deliveryStatus);
        if (!isNew) {
          result.deduplicatedStatuses += 1;
          continue;
        }

        // Look up tenantId for this waMessageId via raw query or superuser lookup
        const existingRows = await prisma.$queryRaw<
          Array<{ id: string; tenantId: string; deliveryStatus: string }>
        >`
          SELECT "id", "tenantId"::text as "tenantId", "deliveryStatus"
          FROM "whatsapp_message_logs"
          WHERE "waMessageId" = ${waMessageId}
          LIMIT 1
        `;

        const existing = existingRows[0];
        if (!existing) {
          continue;
        }

        const currentRank =
          STATUS_RANK[existing.deliveryStatus as WhatsAppDeliveryStatus] ?? 0;
        const nextRank = STATUS_RANK[deliveryStatus] ?? 0;

        if (nextRank > currentRank || deliveryStatus === 'FAILED') {
          await withPopiaRlsTx(existing.tenantId, async (tx) => {
            await tx.whatsAppMessageLog.update({
              where: { id: existing.id },
              data: { deliveryStatus },
            });
          });
        }

        result.processedStatuses += 1;
      }

      // 2. Process Inbound Messages (Interactive button_reply or template button payload)
      const messages = Array.isArray(value?.messages) ? value.messages : [];
      const contactsMeta = Array.isArray(value?.contacts) ? value.contacts : [];

      for (const msg of messages) {
        const inboundWaMessageId = String(msg?.id || '').trim();
        const actionId =
          msg?.interactive?.button_reply?.id ||
          msg?.button?.payload ||
          null;

        const parsedAction = parseInteractiveActionId(actionId);
        if (!parsedAction) continue;

        const rawFromPhone =
          msg?.from ||
          contactsMeta[0]?.wa_id ||
          null;
        const normalizedPhone = normalizeToE164(rawFromPhone);
        const senderBsuid =
          msg?.bsuid ||
          msg?.from_bsuid ||
          contactsMeta[0]?.bsuid ||
          contactsMeta[0]?.user_id ||
          null;

        // Locate the target entity to establish canonical tenantId & account context
        if (parsedAction.entityType === 'ClientChangeRequest') {
          const cr = await prisma.clientChangeRequest.findUnique({
            where: { id: parsedAction.entityId },
            include: {
              project: { select: { id: true, title: true, accountId: true } },
            },
          });

          if (!cr) continue;

          const tenantId = cr.tenantId;
          const resolvedContact = await resolveInboundSenderContact(
            tenantId,
            normalizedPhone,
            senderBsuid,
            cr.project.accountId
          );

          if (!resolvedContact) {
            // Unrecognized sender: do not apply state transition
            continue;
          }

          const targetStatus = parsedAction.verb === 'APPROVE' ? 'APPROVED' : 'REJECTED';

          // Idempotency check: if already transitioned to targetStatus, skip duplicate transition
          if (cr.status.toUpperCase() === targetStatus) {
            result.idempotentApprovals += 1;
            continue;
          }

          const signedAt = new Date();
          const senderLabel = `${resolvedContact.firstName} ${resolvedContact.lastName}`.trim();
          const identifierTag = senderBsuid
            ? `BSUID:${senderBsuid}`
            : `WA:${normalizedPhone || resolvedContact.email}`;

          const updatedCr = await withTenantTx(tenantId, async (tx) => {
            const stamp = `[WHATSAPP ${targetStatus} by ${senderLabel} (${identifierTag}) at ${signedAt.toISOString()}]`;
            const nextNotes = cr.clientNotes ? `${cr.clientNotes}\n${stamp}` : stamp;

            return tx.clientChangeRequest.update({
              where: { id: cr.id },
              data: {
                status: targetStatus,
                clientNotes: nextNotes,
              },
            });
          });

          // Log inbound message & tamper-evident PopiaAuditLog inside RLS transaction
          await withPopiaRlsTx(tenantId, async (popiaTx, tenantUuid) => {
            if (inboundWaMessageId) {
              const dupLog = await popiaTx.whatsAppMessageLog.findUnique({
                where: { waMessageId: inboundWaMessageId },
              });
              if (!dupLog) {
                await popiaTx.whatsAppMessageLog.create({
                  data: {
                    tenantId: tenantUuid,
                    accountId: resolvedContact.accountId,
                    contactId: resolvedContact.id,
                    recipientPhone: normalizedPhone,
                    bsuid: senderBsuid,
                    waMessageId: inboundWaMessageId,
                    direction: 'INBOUND',
                    entityType: 'ClientChangeRequest',
                    entityId: cr.id,
                    deliveryStatus: 'READ',
                    interactiveActionId: parsedAction.rawActionId,
                  },
                });
              }
            }

            await insertChainedPopiaAuditLog(popiaTx, {
              tenantId,
              actorUserId: resolvedContact.id,
              actorAgent: 'human',
              action:
                targetStatus === 'APPROVED'
                  ? 'WHATSAPP_CHANGE_REQUEST_APPROVED'
                  : 'WHATSAPP_CHANGE_REQUEST_REJECTED',
              entityType: 'ClientChangeRequest',
              entityId: cr.id,
              fieldsAccessed: {
                channel: 'WHATSAPP_CLOUD_API',
                contactId: resolvedContact.id,
                accountId: resolvedContact.accountId,
                senderPhone: normalizedPhone,
                bsuid: senderBsuid,
                interactiveActionId: parsedAction.rawActionId,
                previousStatus: cr.status,
                newStatus: updatedCr.status,
                waMessageId: inboundWaMessageId || null,
              },
              createdAt: signedAt,
            });
          });

          const realtimePayload = {
            entityType: 'ClientChangeRequest',
            entityId: cr.id,
            projectId: cr.projectId,
            status: updatedCr.status,
            channel: 'WHATSAPP',
            contactId: resolvedContact.id,
            updatedAt: signedAt.toISOString(),
          };
          broadcastToProject(tenantId, cr.projectId, 'portal:approval_updated', realtimePayload);
          broadcastToTenant(tenantId, 'portal:approval_updated', realtimePayload);

          result.processedApprovals += 1;
        } else if (parsedAction.entityType === 'Quote') {
          const quote = await prisma.quote.findUnique({
            where: { id: parsedAction.entityId },
            include: {
              project: { select: { id: true, accountId: true } },
            },
          });

          if (!quote) continue;

          const tenantId = quote.tenantId;
          const accountId = quote.accountId || quote.project?.accountId || null;
          const resolvedContact = await resolveInboundSenderContact(
            tenantId,
            normalizedPhone,
            senderBsuid,
            accountId
          );

          if (!resolvedContact) continue;

          const targetStatus = parsedAction.verb === 'APPROVE' ? 'ACCEPTED' : 'REJECTED';
          if (quote.status.toUpperCase() === targetStatus) {
            result.idempotentApprovals += 1;
            continue;
          }

          const signedAt = new Date();
          const senderLabel = `${resolvedContact.firstName} ${resolvedContact.lastName}`.trim();
          const identifierTag = senderBsuid
            ? `BSUID:${senderBsuid}`
            : `WA:${normalizedPhone || resolvedContact.email}`;

          const updatedQuote = await withTenantTx(tenantId, async (tx) => {
            const stamp = `[WHATSAPP ${targetStatus} by ${senderLabel} (${identifierTag}) at ${signedAt.toISOString()}]`;
            const nextNotes = quote.notes ? `${quote.notes}\n${stamp}` : stamp;

            return tx.quote.update({
              where: { id: quote.id },
              data: {
                status: targetStatus,
                notes: nextNotes,
              },
            });
          });

          await withPopiaRlsTx(tenantId, async (popiaTx, tenantUuid) => {
            if (inboundWaMessageId) {
              const dupLog = await popiaTx.whatsAppMessageLog.findUnique({
                where: { waMessageId: inboundWaMessageId },
              });
              if (!dupLog) {
                await popiaTx.whatsAppMessageLog.create({
                  data: {
                    tenantId: tenantUuid,
                    accountId: resolvedContact.accountId,
                    contactId: resolvedContact.id,
                    recipientPhone: normalizedPhone,
                    bsuid: senderBsuid,
                    waMessageId: inboundWaMessageId,
                    direction: 'INBOUND',
                    entityType: 'Quote',
                    entityId: quote.id,
                    deliveryStatus: 'READ',
                    interactiveActionId: parsedAction.rawActionId,
                  },
                });
              }
            }

            await insertChainedPopiaAuditLog(popiaTx, {
              tenantId,
              actorUserId: resolvedContact.id,
              actorAgent: 'human',
              action:
                targetStatus === 'ACCEPTED'
                  ? 'WHATSAPP_QUOTE_ACCEPTED'
                  : 'WHATSAPP_QUOTE_REJECTED',
              entityType: 'Quote',
              entityId: quote.id,
              fieldsAccessed: {
                channel: 'WHATSAPP_CLOUD_API',
                contactId: resolvedContact.id,
                accountId: resolvedContact.accountId,
                senderPhone: normalizedPhone,
                bsuid: senderBsuid,
                interactiveActionId: parsedAction.rawActionId,
                previousStatus: quote.status,
                newStatus: updatedQuote.status,
                waMessageId: inboundWaMessageId || null,
              },
              createdAt: signedAt,
            });
          });

          const realtimePayload = {
            entityType: 'Quote',
            entityId: quote.id,
            projectId: quote.projectId,
            status: updatedQuote.status,
            channel: 'WHATSAPP',
            contactId: resolvedContact.id,
            updatedAt: signedAt.toISOString(),
          };
          if (quote.projectId) {
            broadcastToProject(tenantId, quote.projectId, 'portal:approval_updated', realtimePayload);
          }
          broadcastToTenant(tenantId, 'portal:approval_updated', realtimePayload);

          result.processedApprovals += 1;
        }
      }
    }
  }

  return result;
}

/**
 * Resolve an inbound WhatsApp sender to a tenant `Contact` by `bsuid` (Meta Business-Scoped User ID)
 * or E.164 `from` phone number (`wa_id`), enforcing account match when `expectedAccountId` is provided.
 */
async function resolveInboundSenderContact(
  tenantId: string,
  normalizedPhone: string | null,
  bsuid: string | null,
  expectedAccountId: string | null
) {
  return withTenantTx(tenantId, async (tx, canonicalTenantId) => {
    // 1. Try BSUID lookup via prior WhatsAppMessageLog
    if (bsuid) {
      const priorLog = await withPopiaRlsTx(canonicalTenantId, async (popiaTx) => {
        return popiaTx.whatsAppMessageLog.findFirst({
          where: {
            tenantId: toTenantUuid(canonicalTenantId),
            bsuid,
            contactId: { not: null },
          },
          orderBy: { createdAt: 'desc' },
        });
      });

      if (priorLog?.contactId) {
        const contact = await tx.contact.findFirst({
          where: {
            id: priorLog.contactId,
            tenantId: canonicalTenantId,
            ...(expectedAccountId ? { accountId: expectedAccountId } : {}),
          },
        });
        if (contact) return contact;
      }

      // Fallback: inspect Contact.customFields.whatsappBsuid
      const accountContacts = await tx.contact.findMany({
        where: {
          tenantId: canonicalTenantId,
          ...(expectedAccountId ? { accountId: expectedAccountId } : {}),
        },
      });
      const matchedByCustomField = accountContacts.find((c) => {
        const cf = (c.customFields as Record<string, any>) || {};
        return cf.whatsappBsuid === bsuid || cf.bsuid === bsuid;
      });
      if (matchedByCustomField) return matchedByCustomField;
    }

    // 2. Try E.164 phone match against Contact.mobile / Contact.phone
    if (normalizedPhone) {
      const candidates = await tx.contact.findMany({
        where: {
          tenantId: canonicalTenantId,
          ...(expectedAccountId ? { accountId: expectedAccountId } : {}),
        },
      });

      const match = candidates.find((c) => {
        return (
          normalizeToE164(c.mobile) === normalizedPhone ||
          normalizeToE164(c.phone) === normalizedPhone
        );
      });
      if (match) return match;
    }

    return null;
  });
}

export function createWhatsAppWorker(concurrency = 5): Worker<WhatsAppJobPayload> {
  const worker = new Worker<WhatsAppJobPayload>(
    QUEUE_NAMES.WHATSAPP,
    async (job: Job<WhatsAppJobPayload>) => {
      const payload = job.data;

      if (payload.type === 'webhook_inbound' && payload.rawPayload) {
        return processWhatsAppWebhookPayload(payload.rawPayload);
      }

      if (payload.type === 'outbound_template' && payload.outboundRequest) {
        return dispatchWhatsAppApproval({
          ...payload.outboundRequest,
          enqueueOnly: false,
        });
      }

      return { skipped: true };
    },
    {
      connection: getSharedWorkerBaseRedis(),
      concurrency,
    }
  );

  worker.on('failed', (job, err) => {
    console.error(`[WhatsAppWorker] Job ${job?.id} failed:`, err?.message);
  });

  worker.on('error', (err) => {
    console.warn('[WhatsAppWorker Warning]:', err.message);
  });

  return worker;
}

export default createWhatsAppWorker;
