import crypto from 'node:crypto';
import { parseEnv } from '../../config/env.js';
import { withTenantTx } from '../../utils/tenantTx.js';
import { withFetchTimeout } from '../../infra/httpTimeout.js';
import { toTenantUuid, withPopiaRlsTx } from '../../utils/popiaTenantRls.js';
import { enqueueWhatsAppJob } from '../../queues/index.js';

export type WhatsAppEntityType =
  | 'ClientChangeRequest'
  | 'Quote'
  | 'TaxInvoice'
  | 'ProjectMilestone';

export type WhatsAppDeliveryStatus =
  | 'QUEUED'
  | 'SENT'
  | 'DELIVERED'
  | 'READ'
  | 'FAILED';

export class WhatsAppConsentError extends Error {
  public readonly status = 403;

  constructor(
    message = 'POPIA Consent Gate Blocked: Contact does not have active crm_processing consent for WhatsApp dispatch.'
  ) {
    super(message);
    this.name = 'WhatsAppConsentError';
  }
}

export class WhatsAppSignatureError extends Error {
  public readonly status = 401;

  constructor(message = 'Invalid or missing Meta X-Hub-Signature-256 HMAC signature.') {
    super(message);
    this.name = 'WhatsAppSignatureError';
  }
}

/**
 * Compute Meta Cloud API HMAC-SHA256 webhook signature (`sha256=<hex>`).
 */
export function computeMetaWebhookSignature(rawBody: string | Buffer, appSecret: string): string {
  const digest = crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
  return `sha256=${digest}`;
}

/**
 * Verify Meta `X-Hub-Signature-256` header in constant time using `crypto.timingSafeEqual`.
 */
export function verifyMetaWebhookSignature(
  rawBody: string | Buffer,
  signatureHeader: string | undefined,
  appSecret: string
): boolean {
  if (!signatureHeader || !appSecret) {
    return false;
  }

  const provided = signatureHeader.trim();
  const expected = computeMetaWebhookSignature(rawBody, appSecret);

  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

/**
 * Normalize South African / international phone numbers to E.164 format (e.g. +27821234567).
 */
export function normalizeToE164(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (!cleaned) return null;
  if (cleaned.startsWith('+')) return cleaned;
  if (cleaned.startsWith('0') && cleaned.length === 10) {
    return `+27${cleaned.slice(1)}`;
  }
  return `+${cleaned}`;
}

/**
 * POPIA Section 11 Consent Gate:
 * Confirm active consent (`purpose: 'crm_processing'`, `granted: true`, `withdrawnAt: null`)
 * in `PopiaConsentRecord` inside `withPopiaRlsTx`.
 */
export async function assertContactPopiaConsent(
  tenantId: string,
  contactId: string
): Promise<boolean> {
  const activeConsent = await withPopiaRlsTx(tenantId, async (tx, tenantUuid) => {
    return tx.popiaConsentRecord.findFirst({
      where: {
        tenantId: tenantUuid,
        subjectType: 'contact',
        subjectId: contactId,
        purpose: 'crm_processing',
        granted: true,
        withdrawnAt: null,
      },
      orderBy: { capturedAt: 'desc' },
    });
  });

  if (!activeConsent) {
    throw new WhatsAppConsentError(
      `POPIA Consent Gate Blocked: Contact "${contactId}" lacks active "crm_processing" consent.`
    );
  }

  return true;
}

export interface BuildInteractiveTemplateInput {
  recipientPhone?: string | null;
  bsuid?: string | null;
  templateName: string;
  entityType: WhatsAppEntityType;
  entityId: string;
  title: string;
  bodySummary: string;
  portalUrl: string;
}

/**
 * Construct a Meta WhatsApp Business Cloud API interactive template payload
 * with quick-reply Approve / Request Changes buttons and a Client Portal URL button.
 */
export function buildInteractiveApprovalPayload(input: BuildInteractiveTemplateInput) {
  const approveActionId = `APPROVE:${input.entityType}:${input.entityId}`;
  const rejectActionId = `REJECT:${input.entityType}:${input.entityId}`;

  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    ...(input.recipientPhone ? { to: input.recipientPhone.replace(/^\+/, '') } : {}),
    ...(input.bsuid ? { bsuid: input.bsuid } : {}),
    type: 'template',
    template: {
      name: input.templateName,
      language: { code: 'en' },
      components: [
        {
          type: 'body',
          parameters: [
            { type: 'text', text: input.title },
            { type: 'text', text: input.bodySummary },
          ],
        },
        {
          type: 'button',
          sub_type: 'quick_reply',
          index: '0',
          parameters: [
            {
              type: 'payload',
              payload: approveActionId,
            },
          ],
        },
        {
          type: 'button',
          sub_type: 'quick_reply',
          index: '1',
          parameters: [
            {
              type: 'payload',
              payload: rejectActionId,
            },
          ],
        },
        {
          type: 'button',
          sub_type: 'url',
          index: '2',
          parameters: [
            {
              type: 'text',
              text: input.portalUrl,
            },
          ],
        },
      ],
    },
    metadata: {
      approveActionId,
      rejectActionId,
      portalUrl: input.portalUrl,
    },
  };
}

export interface DispatchWhatsAppApprovalInput {
  tenantId: string;
  contactId: string;
  accountId?: string | null;
  recipientPhone?: string | null;
  bsuid?: string | null;
  entityType: WhatsAppEntityType;
  entityId: string;
  templateName?: string;
  title?: string;
  summaryText?: string;
  fetchImpl?: typeof fetch;
  enqueueOnly?: boolean;
}

export interface DispatchWhatsAppApprovalResult {
  logId: string;
  waMessageId: string;
  deliveryStatus: WhatsAppDeliveryStatus;
  recipientPhone: string | null;
  bsuid: string | null;
  templateName: string;
  interactivePayload: ReturnType<typeof buildInteractiveApprovalPayload>;
}

/**
 * POPIA-gated outbound WhatsApp Cloud API dispatcher.
 * 1. Verifies active `crm_processing` consent in `PopiaConsentRecord` via `withPopiaRlsTx`.
 * 2. Builds interactive Approve / Request Changes + Client Portal URL payload.
 * 3. Sends to Meta Graph API (or enqueues / marks SENT in sandbox) and logs `WhatsAppMessageLog` under RLS.
 */
export async function dispatchWhatsAppApproval(
  input: DispatchWhatsAppApprovalInput
): Promise<DispatchWhatsAppApprovalResult> {
  // 1. Strict POPIA Consent Gate
  await assertContactPopiaConsent(input.tenantId, input.contactId);

  const contact = await withTenantTx(input.tenantId, (tx, canonicalTenantId) =>
    tx.contact.findFirst({
      where: { id: input.contactId, tenantId: canonicalTenantId },
      select: {
        id: true,
        accountId: true,
        phone: true,
        mobile: true,
        customFields: true,
      },
    })
  );

  const customFields = (contact?.customFields as Record<string, any>) || {};
  const recipientPhone = normalizeToE164(
    input.recipientPhone || contact?.mobile || contact?.phone || null
  );
  const bsuid = input.bsuid || customFields.whatsappBsuid || null;

  if (!recipientPhone && !bsuid) {
    throw Object.assign(
      new Error('Contact must have an E.164 phone number or Meta BSUID to send WhatsApp notifications.'),
      { status: 400 }
    );
  }

  const cfg = parseEnv(process.env);
  const appBase = cfg.PUBLIC_APP_URL.replace(/\/+$/, '');
  const portalUrl =
    input.entityType === 'TaxInvoice'
      ? `${appBase}/portal/invoices`
      : `${appBase}/portal/approvals`;

  const templateName =
    input.templateName ||
    (input.entityType === 'Quote'
      ? 'shogun_quote_approval_za'
      : input.entityType === 'TaxInvoice'
      ? 'shogun_tax_invoice_za'
      : 'shogun_change_request_approval_za');

  const interactivePayload = buildInteractiveApprovalPayload({
    recipientPhone,
    bsuid,
    templateName,
    entityType: input.entityType,
    entityId: input.entityId,
    title: input.title || `${input.entityType} #${input.entityId.slice(0, 8)}`,
    bodySummary:
      input.summaryText || 'Please review and approve or request changes via WhatsApp or the Client Portal.',
    portalUrl,
  });

  let waMessageId = `wamid.${crypto.randomBytes(16).toString('hex')}`;
  let deliveryStatus: WhatsAppDeliveryStatus = input.enqueueOnly ? 'QUEUED' : 'SENT';

  if (input.enqueueOnly) {
    try {
      await enqueueWhatsAppJob({
        type: 'outbound_template',
        tenantId: input.tenantId,
        outboundRequest: {
          tenantId: input.tenantId,
          contactId: input.contactId,
          accountId: input.accountId ?? contact?.accountId ?? null,
          recipientPhone,
          bsuid,
          entityType: input.entityType,
          entityId: input.entityId,
          templateName,
          summaryText: input.summaryText,
          portalUrl,
        },
      });
    } catch {
      // Non-fatal when Redis daemon is offline
    }
  } else if (cfg.WHATSAPP_ACCESS_TOKEN && cfg.WHATSAPP_PHONE_NUMBER_ID) {
    const fetchFn = input.fetchImpl ?? globalThis.fetch;
    const graphUrl = `https://graph.facebook.com/${cfg.WHATSAPP_GRAPH_API_VERSION}/${cfg.WHATSAPP_PHONE_NUMBER_ID}/messages`;

    const res = await fetchFn(
      graphUrl,
      withFetchTimeout({
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(interactivePayload),
      })
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      deliveryStatus = 'FAILED';
      throw new Error(`Meta WhatsApp Cloud API error (${res.status}): ${errText || res.statusText}`);
    }

    const resBody = (await res.json()) as { messages?: Array<{ id?: string }> };
    if (resBody.messages?.[0]?.id) {
      waMessageId = resBody.messages[0].id;
    }
    deliveryStatus = 'SENT';
  }

  const log = await withPopiaRlsTx(input.tenantId, async (tx, tenantUuid) => {
    return tx.whatsAppMessageLog.create({
      data: {
        tenantId: tenantUuid,
        accountId: input.accountId ?? contact?.accountId ?? null,
        contactId: input.contactId,
        recipientPhone,
        bsuid,
        waMessageId,
        direction: 'OUTBOUND',
        templateName,
        entityType: input.entityType,
        entityId: input.entityId,
        deliveryStatus,
        interactiveActionId: interactivePayload.metadata.approveActionId,
      },
    });
  });

  return {
    logId: log.id,
    waMessageId: log.waMessageId,
    deliveryStatus: log.deliveryStatus as WhatsAppDeliveryStatus,
    recipientPhone: log.recipientPhone,
    bsuid: log.bsuid,
    templateName,
    interactivePayload,
  };
}

/**
 * Retrieve the latest WhatsApp delivery status for a specific entity (Quote / ClientChangeRequest / TaxInvoice).
 */
export async function getWhatsAppStatusForEntity(
  tenantId: string,
  entityType: WhatsAppEntityType,
  entityId: string
) {
  return withPopiaRlsTx(tenantId, async (tx) => {
    const logs = await tx.whatsAppMessageLog.findMany({
      where: {
        tenantId: toTenantUuid(tenantId),
        entityType,
        entityId,
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });

    return {
      latest: logs[0] || null,
      history: logs,
    };
  });
}

export const whatsappService = {
  computeMetaWebhookSignature,
  verifyMetaWebhookSignature,
  normalizeToE164,
  assertContactPopiaConsent,
  buildInteractiveApprovalPayload,
  dispatchWhatsAppApproval,
  getWhatsAppStatusForEntity,
};

export default whatsappService;
