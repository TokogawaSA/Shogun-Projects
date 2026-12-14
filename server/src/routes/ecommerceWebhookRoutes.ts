import { Router, Request, Response } from 'express';
import { prisma } from '../config/db.js';
import {
  createEcommerceAdapter,
  decryptEcommerceCredentials,
  type EcommercePlatform,
} from '../modules/ecommerce/index.js';
import { enqueueEcommerceInboundJob } from '../queues/index.js';

export const ecommerceWebhookRouter = Router();

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function extractRawBodyBuffer(req: Request): Buffer {
  const anyReq = req as any;
  if (Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (Buffer.isBuffer(anyReq.rawBodyBuffer)) {
    return anyReq.rawBodyBuffer;
  }
  if (typeof anyReq.rawBody === 'string') {
    return Buffer.from(anyReq.rawBody, 'utf8');
  }
  return Buffer.from(JSON.stringify(req.body ?? {}), 'utf8');
}

function normalizeHeaders(req: Request): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') {
      headers[key.toLowerCase()] = value;
    } else if (Array.isArray(value) && value.length > 0) {
      headers[key.toLowerCase()] = value[0];
    }
  }
  return headers;
}

function parseJsonBody(req: Request, rawBodyBuffer: Buffer): Record<string, any> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, any>;
  }
  try {
    return JSON.parse(rawBodyBuffer.toString('utf8')) as Record<string, any>;
  } catch {
    return {};
  }
}

async function handlePlatformWebhook(
  platform: EcommercePlatform,
  req: Request,
  res: Response
): Promise<void> {
  const startedAt = Date.now();
  const { storeId } = req.params;

  if (!storeId || !UUID_REGEX.test(storeId)) {
    res.status(400).json({ error: 'Invalid storeId format. Expected UUID.' });
    return;
  }

  try {
    const store = await prisma.ecommerceStoreConnection.findFirst({
      where: {
        id: storeId,
        platform,
        isActive: true,
      },
    });

    if (!store) {
      res.status(404).json({ error: `Active ${platform} store connection not found.` });
      return;
    }

    const creds = decryptEcommerceCredentials<{ webhookSecret?: string }>(
      store.encryptedCredentials
    );
    const webhookSecret = creds.webhookSecret || '';

    const rawBodyBuffer = extractRawBodyBuffer(req);
    const headers = normalizeHeaders(req);
    const adapter = createEcommerceAdapter(platform);

    const isSignatureValid = adapter.verifyWebhookSignature(
      rawBodyBuffer,
      headers,
      webhookSecret
    );

    if (!isSignatureValid) {
      res.status(401).json({
        error: `Invalid ${platform} webhook HMAC-SHA256 signature.`,
      });
      return;
    }

    const parsedBody = parseJsonBody(req, rawBodyBuffer);
    const topic =
      platform === 'SHOPIFY'
        ? headers['x-shopify-topic'] || 'orders/paid'
        : headers['x-wc-webhook-topic'] || 'order.updated';

    const webhookDeliveryId =
      platform === 'SHOPIFY'
        ? headers['x-shopify-webhook-id']
        : headers['x-wc-webhook-delivery-id'];

    const externalId =
      parsedBody?.id !== undefined && parsedBody?.id !== null
        ? String(parsedBody.id)
        : undefined;

    let queued = true;
    try {
      await enqueueEcommerceInboundJob({
        tenantId: store.tenantId,
        storeId: store.id,
        platform,
        topic,
        externalId,
        payload: parsedBody,
        receivedAt: new Date().toISOString(),
        sourceIp: req.ip,
        webhookDeliveryId,
      });
    } catch (queueErr: any) {
      queued = false;
      console.warn(
        `[EcommerceWebhook] Failed to enqueue ${platform} webhook for store ${store.id}:`,
        queueErr.message
      );
    }

    res.status(200).json({
      accepted: true,
      queued,
      platform,
      storeId: store.id,
      topic,
      externalId,
      latencyMs: Date.now() - startedAt,
    });
  } catch (err: any) {
    console.error(`[EcommerceWebhook] Error handling ${platform} webhook:`, err.message);
    res.status(500).json({
      error:
        process.env.NODE_ENV === 'production'
          ? `Failed to ingest ${platform} webhook.`
          : err.message || `Failed to ingest ${platform} webhook.`,
    });
  }
}

/**
 * POST /api/v1/webhooks/ecommerce/shopify/:storeId
 * Verifies X-Shopify-Hmac-Sha256 against raw request bytes, responds 200 within <300ms,
 * and enqueues onto ecommerceInboundQueue (BullMQ).
 */
ecommerceWebhookRouter.post('/shopify/:storeId', async (req: Request, res: Response) => {
  await handlePlatformWebhook('SHOPIFY', req, res);
});

/**
 * POST /api/v1/webhooks/ecommerce/woocommerce/:storeId
 * Verifies X-WC-Webhook-Signature against raw request bytes, responds 200 within <300ms,
 * and enqueues onto ecommerceInboundQueue (BullMQ).
 */
ecommerceWebhookRouter.post('/woocommerce/:storeId', async (req: Request, res: Response) => {
  await handlePlatformWebhook('WOOCOMMERCE', req, res);
});

export default ecommerceWebhookRouter;
