import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { withTenantTx } from '../utils/tenantTx.js';
import { parseEnv } from '../config/env.js';
import { timingSafeStringEqual } from '../infra/aes256GcmVault.js';
import { enqueueWhatsAppJob } from '../queues/index.js';
import {
  verifyMetaWebhookSignature,
  dispatchWhatsAppApproval,
  getWhatsAppStatusForEntity,
  WhatsAppConsentError,
  type WhatsAppEntityType,
} from '../modules/whatsapp/whatsappService.js';

export const whatsappWebhookRouter = Router();
export const whatsappRouter = Router();

/**
 * GET /api/v1/webhooks/whatsapp
 * Meta Cloud API Webhook Challenge Verification.
 */
whatsappWebhookRouter.get('/whatsapp', (req: Request, res: Response) => {
  const mode = typeof req.query['hub.mode'] === 'string' ? req.query['hub.mode'] : '';
  const verifyToken =
    typeof req.query['hub.verify_token'] === 'string' ? req.query['hub.verify_token'] : '';
  const challenge =
    typeof req.query['hub.challenge'] === 'string' ? req.query['hub.challenge'] : '';

  const cfg = parseEnv(process.env);
  const expectedToken = cfg.WHATSAPP_VERIFY_TOKEN || process.env.WHATSAPP_VERIFY_TOKEN || '';

  if (mode === 'subscribe' && expectedToken && timingSafeStringEqual(verifyToken, expectedToken) && challenge) {
    res.status(200).type('text/plain').send(challenge);
    return;
  }

  res.status(403).json({
    error: 'Forbidden: Meta WhatsApp webhook verification token mismatch.',
  });
});

/**
 * POST /api/v1/webhooks/whatsapp
 * Constant-time HMAC-SHA256 verification (`X-Hub-Signature-256`) + fast-ack (<250ms)
 * enqueueing onto `shogun-whatsapp-queue`.
 */
whatsappWebhookRouter.post('/whatsapp', (req: Request, res: Response) => {
  const cfg = parseEnv(process.env);
  const appSecret = cfg.META_APP_SECRET || process.env.META_APP_SECRET || '';
  const signatureHeader =
    typeof req.headers['x-hub-signature-256'] === 'string'
      ? req.headers['x-hub-signature-256']
      : undefined;

  const rawBody: string | Buffer =
    (req as any).rawBodyBuffer ||
    (req as any).rawBody ||
    JSON.stringify(req.body || {});

  if (!appSecret || !verifyMetaWebhookSignature(rawBody, signatureHeader, appSecret)) {
    res.status(401).json({
      error: 'Unauthorized: Invalid or missing Meta X-Hub-Signature-256 signature.',
    });
    return;
  }

  const receivedAt = new Date().toISOString();

  // Respond immediately (<250ms) so Meta never times out or retries unnecessarily
  res.status(200).json({
    ok: true,
    queued: true,
    receivedAt,
  });

  // Fire-and-forget enqueue onto BullMQ shogun-whatsapp-queue
  void enqueueWhatsAppJob({
    type: 'webhook_inbound',
    rawPayload: req.body || {},
    receivedAt,
  }).catch((err) => {
    console.warn('[WhatsApp Webhook] Queue enqueue deferred (Redis offline):', err?.message);
  });
});

// ==========================================
// Authenticated Tenant WhatsApp Dispatch & Status Routes
// ==========================================

const sendWhatsAppSchema = z.object({
  contactId: z.string().min(1, 'contactId is required.'),
  accountId: z.string().optional().nullable(),
  recipientPhone: z.string().optional().nullable(),
  bsuid: z.string().optional().nullable(),
  entityType: z.enum(['ClientChangeRequest', 'Quote', 'TaxInvoice', 'ProjectMilestone']),
  entityId: z.string().min(1, 'entityId is required.'),
  templateName: z.string().optional(),
  title: z.string().optional(),
  summaryText: z.string().optional(),
});

/**
 * POST /api/v1/whatsapp/send
 * Dispatch an interactive POPIA-gated WhatsApp approval template for a Quote, ClientChangeRequest, or TaxInvoice.
 */
whatsappRouter.post('/send', async (req: Request, res: Response) => {
  try {
    const parsed = sendWhatsAppSchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation error',
        details: parsed.error.flatten(),
      });
      return;
    }

    const result = await dispatchWhatsAppApproval({
      tenantId: req.user!.tenantId,
      ...parsed.data,
    });

    if (parsed.data.entityType === 'Quote') {
      await withTenantTx(req.user!.tenantId, (tx, canonicalTenantId) =>
        tx.quote.updateMany({
          where: {
            id: parsed.data.entityId,
            tenantId: canonicalTenantId,
            status: { in: ['draft', 'DRAFT'] },
          },
          data: { status: 'presented' },
        })
      );
    } else if (parsed.data.entityType === 'TaxInvoice') {
      await withTenantTx(req.user!.tenantId, (tx, canonicalTenantId) =>
        tx.taxInvoice.updateMany({
          where: {
            id: parsed.data.entityId,
            tenantId: canonicalTenantId,
            status: 'DRAFT',
          },
          data: { status: 'ISSUED' },
        })
      );
    }

    res.status(201).json(result);
  } catch (err: any) {
    if (err instanceof WhatsAppConsentError || err.status === 403) {
      res.status(403).json({ error: err.message });
      return;
    }
    res.status(err.status || 500).json({
      error: err.message || 'Failed to dispatch WhatsApp notification.',
    });
  }
});

/**
 * GET /api/v1/whatsapp/status/:entityType/:entityId
 * Return live Sent / Delivered / Read status for UI badges.
 */
whatsappRouter.get('/status/:entityType/:entityId', async (req: Request, res: Response) => {
  try {
    const entityType = req.params.entityType as WhatsAppEntityType;
    const entityId = req.params.entityId;

    const validTypes: WhatsAppEntityType[] = [
      'ClientChangeRequest',
      'Quote',
      'TaxInvoice',
      'ProjectMilestone',
    ];
    if (!validTypes.includes(entityType)) {
      res.status(400).json({ error: 'Invalid WhatsApp entityType.' });
      return;
    }

    const result = await getWhatsAppStatusForEntity(
      req.user!.tenantId,
      entityType,
      entityId
    );
    res.json(result);
  } catch (err: any) {
    res.status(500).json({
      error: err.message || 'Failed to fetch WhatsApp delivery status.',
    });
  }
});

export default whatsappWebhookRouter;
