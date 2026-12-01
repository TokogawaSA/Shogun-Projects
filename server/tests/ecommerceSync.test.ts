import crypto from 'node:crypto';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { prisma } from '../src/config/db.js';
import { disconnectRedis } from '../src/config/redis.js';
import {
  ShopifyAdapter,
  WooCommerceAdapter,
  encryptEcommerceCredentials,
  decryptEcommerceCredentials,
} from '../src/modules/ecommerce/index.js';
import {
  processEcommerceInboundEvent,
  pushInventoryWithEchoGuard,
  buildEcommerceEchoKey,
  clearLocalEchoFallback,
  type RedisEchoStore,
} from '../src/workers/ecommerceSyncWorker.js';

function createMockRedisEchoStore(): RedisEchoStore & { store: Map<string, { value: string; ttl?: number }> } {
  const store = new Map<string, { value: string; ttl?: number }>();
  return {
    store,
    async get(key: string) {
      return store.get(key)?.value ?? null;
    },
    async set(key: string, value: string, _mode?: 'EX', duration?: number) {
      store.set(key, { value, ttl: duration });
      return 'OK';
    },
    async del(key: string) {
      store.delete(key);
      return 1;
    },
  };
}

describe('Phase 1 – WooCommerce & Shopify E-Commerce Sync Module', () => {
  // Use a canonical UUID tenantId so both core TEXT tenantId tables and @db.Uuid RLS tables match identically
  const tenantId = crypto.randomUUID();
  let testUserId = '';
  let shopifyStoreId = '';
  let wooStoreId = '';

  const shopifyWebhookSecret = 'shpss_test_webhook_secret_za_2026';
  const wooWebhookSecret = 'wc_wh_secret_za_2026';

  beforeAll(async () => {
    process.env.ECOMMERCE_ENCRYPTION_KEY = 'test-ecommerce-aes256gcm-master-key-za';

    await prisma.tenant.create({
      data: {
        id: tenantId,
        name: 'Cape Town Solar & Hardware (Pty) Ltd',
      },
    });

    const user = await prisma.user.create({
      data: {
        tenantId,
        email: `ecom.admin.${tenantId.slice(0, 8)}@shogun.co.za`,
        passwordHash: 'hashed_pw',
        displayName: 'Sipho Ndlovu',
        role: 'admin',
        isTenantAdmin: true,
      },
    });
    testUserId = user.id;

    const shopifyStore = await prisma.ecommerceStoreConnection.create({
      data: {
        tenantId,
        platform: 'SHOPIFY',
        storeName: 'Cape Solar Shopify',
        storeUrl: 'cape-solar.myshopify.com',
        encryptedCredentials: encryptEcommerceCredentials({
          accessToken: 'shpat_test_access_token_12345',
          webhookSecret: shopifyWebhookSecret,
          locationId: '987654321',
        }),
        syncDirection: 'TWO_WAY_INVENTORY',
        autoCreateInvoices: true,
        isActive: true,
      },
    });
    shopifyStoreId = shopifyStore.id;

    const wooStore = await prisma.ecommerceStoreConnection.create({
      data: {
        tenantId,
        platform: 'WOOCOMMERCE',
        storeName: 'Cape Solar WooCommerce',
        storeUrl: 'https://shop.capesolar.co.za',
        encryptedCredentials: encryptEcommerceCredentials({
          consumerKey: 'ck_test_consumer_key_za',
          consumerSecret: 'cs_test_consumer_secret_za',
          webhookSecret: wooWebhookSecret,
        }),
        syncDirection: 'TWO_WAY_INVENTORY',
        autoCreateInvoices: true,
        isActive: true,
      },
    });
    wooStoreId = wooStore.id;
  });

  beforeEach(() => {
    clearLocalEchoFallback();
  });

  afterAll(async () => {
    try {
      await prisma.ecommerceStoreConnection.deleteMany({ where: { tenantId } });
      await prisma.popiaConsentRecord.deleteMany({ where: { tenantId } });
      await prisma.tenant.deleteMany({ where: { id: tenantId } });
    } finally {
      await disconnectRedis();
      await prisma.$disconnect();
    }
  });

  it('encrypts and decrypts E-Commerce store credentials with AES-256-GCM', () => {
    const creds = {
      accessToken: 'shpat_live_998877',
      webhookSecret: 'shpss_live_112233',
    };
    const encrypted = encryptEcommerceCredentials(creds);
    expect(encrypted.startsWith('aes256gcm:v1:')).toBe(true);
    expect(encrypted).not.toContain('shpat_live_998877');

    const decrypted = decryptEcommerceCredentials<typeof creds>(encrypted);
    expect(decrypted).toEqual(creds);
  });

  it('verifies ShopifyAdapter HMAC-SHA256 signatures and rejects tampered payloads', () => {
    const adapter = new ShopifyAdapter();
    const rawPayload = JSON.stringify({
      id: 820982911946154500,
      name: '#1042',
      financial_status: 'paid',
      total_price: '1150.00',
    });
    const rawBuffer = Buffer.from(rawPayload, 'utf8');

    const validSignature = crypto
      .createHmac('sha256', shopifyWebhookSecret)
      .update(rawBuffer)
      .digest('base64');

    expect(
      adapter.verifyWebhookSignature(
        rawBuffer,
        { 'X-Shopify-Hmac-Sha256': validSignature },
        shopifyWebhookSecret
      )
    ).toBe(true);

    // Reject tampered body
    const tamperedBuffer = Buffer.from(rawPayload.replace('1150.00', '1.00'), 'utf8');
    expect(
      adapter.verifyWebhookSignature(
        tamperedBuffer,
        { 'X-Shopify-Hmac-Sha256': validSignature },
        shopifyWebhookSecret
      )
    ).toBe(false);

    // Reject wrong secret
    expect(
      adapter.verifyWebhookSignature(
        rawBuffer,
        { 'X-Shopify-Hmac-Sha256': validSignature },
        'wrong_secret'
      )
    ).toBe(false);
  });

  it('verifies WooCommerceAdapter HMAC-SHA256 signatures and rejects tampered payloads', () => {
    const adapter = new WooCommerceAdapter();
    const rawPayload = JSON.stringify({
      id: 4512,
      number: 'WC-4512',
      status: 'completed',
      total: '2300.00',
    });
    const rawBuffer = Buffer.from(rawPayload, 'utf8');

    const validSignature = crypto
      .createHmac('sha256', wooWebhookSecret)
      .update(rawBuffer)
      .digest('base64');

    expect(
      adapter.verifyWebhookSignature(
        rawBuffer,
        { 'X-WC-Webhook-Signature': validSignature },
        wooWebhookSecret
      )
    ).toBe(true);

    // Reject tampered body
    const tamperedBuffer = Buffer.from(rawPayload.replace('2300.00', '23.00'), 'utf8');
    expect(
      adapter.verifyWebhookSignature(
        tamperedBuffer,
        { 'X-WC-Webhook-Signature': validSignature },
        wooWebhookSecret
      )
    ).toBe(false);
  });

  it('ingests a paid Shopify order creating Contact, Deal, 15% VAT TaxInvoice, POPIA consent, and PM 360 Task idempotently', async () => {
    const mockRedis = createMockRedisEchoStore();
    const enqueuedAccountingJobs: any[] = [];
    const emittedSocketEvents: Array<{ tenantId: string; event: string; data: any }> = [];

    const shopifyOrderPayload = {
      id: 9001002003,
      name: '#SH-2026-01',
      financial_status: 'paid',
      fulfillment_status: null,
      currency: 'ZAR',
      taxes_included: true,
      subtotal_price: '10000.00',
      total_tax: '1500.00',
      total_price: '11500.00',
      processed_at: '2026-11-28T12:00:00Z',
      updated_at: '2026-11-28T12:01:00Z',
      customer: {
        id: 55443322,
        email: 'lerato.mokoena@example.co.za',
        first_name: 'Lerato',
        last_name: 'Mokoena',
        phone: '+27 82 555 1234',
        orders_count: 3,
        total_spent: '25000.00',
        email_marketing_consent: { state: 'subscribed' },
        default_address: {
          company: 'Mokoena Estates (Pty) Ltd',
          address1: '12 Bree Street',
          city: 'Cape Town',
          province: 'Western Cape',
          zip: '8001',
          country: 'South Africa',
        },
      },
      line_items: [
        {
          id: 1,
          product_id: 77001,
          variant_id: 770011,
          sku: 'SVC-SOLAR-INSTALL',
          title: '5kVA Hybrid Inverter Site Installation',
          quantity: 1,
          price: '11500.00',
          requires_shipping: false,
        },
      ],
    };

    const jobData = {
      tenantId,
      storeId: shopifyStoreId,
      platform: 'SHOPIFY' as const,
      topic: 'orders/paid',
      externalId: String(shopifyOrderPayload.id),
      payload: shopifyOrderPayload,
      receivedAt: new Date().toISOString(),
    };

    const workerOptions = {
      redisClient: mockRedis,
      enqueueAccountingSync: async (payload: any) => {
        enqueuedAccountingJobs.push(payload);
        return {} as any;
      },
      emitSocketEvent: (tId: string, event: string, data: any) => {
        emittedSocketEvents.push({ tenantId: tId, event, data });
      },
    };

    // First delivery
    const firstResult = await processEcommerceInboundEvent(jobData, workerOptions);
    expect(firstResult.status).toBe('SUCCESS');
    expect(firstResult.idempotentReplay).toBe(false);
    expect(firstResult.contactId).toBeDefined();
    expect(firstResult.dealId).toBeDefined();
    expect(firstResult.taxInvoiceId).toBeDefined();
    expect(firstResult.fulfillmentTaskId).toBeDefined();

    // Verify Contact + POPIA marketing consent
    const contact = await prisma.contact.findUniqueOrThrow({
      where: { id: firstResult.contactId! },
    });
    expect(contact.email).toBe('lerato.mokoena@example.co.za');
    expect(contact.phone).toBe('+27 82 555 1234');
    expect((contact.customFields as any).ecommerceOrderCount).toBe(3);
    expect((contact.customFields as any).ecommerceLtv).toBe(25000);

    const consentRecords = await prisma.popiaConsentRecord.findMany({
      where: {
        tenantId,
        subjectType: 'contact',
        subjectId: contact.id,
        purpose: 'marketing',
      },
    });
    expect(consentRecords.length).toBe(1);
    expect(consentRecords[0].granted).toBe(true);

    // Verify Deal is WON
    const deal = await prisma.deal.findUniqueOrThrow({
      where: { id: firstResult.dealId! },
    });
    expect(deal.stage).toBe('WON');
    expect(deal.amount).toBe(11500);

    // Verify SARS 15% VAT TaxInvoice (R11,500.00 incl VAT -> R10,000.00 excl + R1,500.00 VAT)
    const invoice = await prisma.taxInvoice.findUniqueOrThrow({
      where: { id: firstResult.taxInvoiceId! },
    });
    expect(invoice.status).toBe('PAID');
    expect(Number(invoice.subtotalExclVat)).toBe(10000);
    expect(Number(invoice.vatAmount)).toBe(1500);
    expect(Number(invoice.totalInclVat)).toBe(11500);
    expect(Number(invoice.amountPaid)).toBe(11500);

    // Verify accountingSyncQueue job and Socket.io broadcast
    expect(enqueuedAccountingJobs.length).toBe(1);
    expect(enqueuedAccountingJobs[0].taxInvoiceId).toBe(invoice.id);
    expect(emittedSocketEvents.some((e) => e.event === 'ecommerce:order_synced')).toBe(true);

    // Replay the exact same order webhook with blank customer phone to verify idempotency AND non-destructive contact merge
    const replayPayload = {
      ...shopifyOrderPayload,
      customer: {
        ...shopifyOrderPayload.customer,
        phone: '', // Blank store value must NOT overwrite existing CRM phone
      },
    };

    const replayResult = await processEcommerceInboundEvent(
      { ...jobData, payload: replayPayload },
      workerOptions
    );

    expect(replayResult.status).toBe('SUCCESS');
    expect(replayResult.idempotentReplay).toBe(true);
    expect(replayResult.dealId).toBe(firstResult.dealId);
    expect(replayResult.taxInvoiceId).toBe(firstResult.taxInvoiceId);
    expect(replayResult.fulfillmentTaskId).toBe(firstResult.fulfillmentTaskId);

    // Confirm zero duplicate Deals, TaxInvoices, or Fulfillment Tasks were created
    const dealCount = await prisma.deal.count({ where: { tenantId } });
    const invoiceCount = await prisma.taxInvoice.count({ where: { tenantId } });
    const taskCount = await prisma.task.count({
      where: { tenantId, category: 'Ecommerce Fulfillment' },
    });
    expect(dealCount).toBe(1);
    expect(invoiceCount).toBe(1);
    expect(taskCount).toBe(1);
    expect(enqueuedAccountingJobs.length).toBe(1);

    // Confirm non-empty CRM phone was preserved
    const contactAfterReplay = await prisma.contact.findUniqueOrThrow({
      where: { id: firstResult.contactId! },
    });
    expect(contactAfterReplay.phone).toBe('+27 82 555 1234');
  });

  it('prevents infinite echo loops via Redis key tenant:{tenantId}:ecom:echo:{externalId} on outbound inventory updates', async () => {
    const mockRedis = createMockRedisEchoStore();
    const wooStore = await prisma.ecommerceStoreConnection.findUniqueOrThrow({
      where: { id: wooStoreId },
    });

    const capturedWooCalls: Array<{ url: string; method: string; headers: any; body: any }> = [];
    const mockWooFetch: typeof fetch = async (input: any, init?: any) => {
      capturedWooCalls.push({
        url: String(input),
        method: init?.method || 'GET',
        headers: init?.headers || {},
        body: init?.body ? JSON.parse(String(init.body)) : null,
      });
      return new Response(JSON.stringify({ update: [{ id: 8821, stock_quantity: 42 }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const wooAdapter = new WooCommerceAdapter({ fetchImpl: mockWooFetch });

    // 1. Push outbound inventory update to WooCommerce (/products/batch)
    const pushRes = await pushInventoryWithEchoGuard(
      wooStore,
      tenantId,
      '8821',
      null,
      42,
      { adapter: wooAdapter, redisClient: mockRedis, ttlSeconds: 60 }
    );

    const expectedKey = buildEcommerceEchoKey(tenantId, '8821');
    expect(expectedKey).toBe(`tenant:${tenantId}:ecom:echo:8821`);
    expect(pushRes.echoKey).toBe(expectedKey);
    expect(mockRedis.store.get(expectedKey)?.value).toBe('1');
    expect(mockRedis.store.get(expectedKey)?.ttl).toBe(60);

    // Verify WooCommerce REST v3 Basic Auth over HTTPS + /products/batch
    expect(capturedWooCalls.length).toBe(1);
    expect(capturedWooCalls[0].url).toBe('https://shop.capesolar.co.za/wp-json/wc/v3/products/batch');
    expect(capturedWooCalls[0].headers.Authorization).toMatch(/^Basic /);
    expect(capturedWooCalls[0].body.update[0]).toMatchObject({
      id: 8821,
      manage_stock: true,
      stock_quantity: 42,
      stock_status: 'instock',
    });

    // 2. Simulate WooCommerce echoing the product.updated webhook right back to Shogun
    const echoWebhookResult = await processEcommerceInboundEvent(
      {
        tenantId,
        storeId: wooStoreId,
        platform: 'WOOCOMMERCE',
        topic: 'product.updated',
        externalId: '8821',
        payload: {
          id: 8821,
          sku: 'SOL-INV-5K',
          name: '5kVA Hybrid Inverter',
          price: '11500.00',
          stock_quantity: 42,
        },
        receivedAt: new Date().toISOString(),
      },
      { adapter: wooAdapter, redisClient: mockRedis }
    );

    expect(echoWebhookResult.status).toBe('SKIPPED_ECHO');
    expect(echoWebhookResult.skippedEcho).toBe(true);

    // Confirm EcommerceSyncLog recorded SKIPPED_ECHO
    const skippedLogs = await prisma.ecommerceSyncLog.findMany({
      where: {
        tenantId,
        storeId: wooStoreId,
        externalId: '8821',
        status: 'SKIPPED_ECHO',
      },
    });
    expect(skippedLogs.length).toBe(1);
    expect(skippedLogs[0].direction).toBe('INBOUND');
  });

  it('respects Shopify HTTP 429 Retry-After rate limits on API requests', async () => {
    const shopifyStore = await prisma.ecommerceStoreConnection.findUniqueOrThrow({
      where: { id: shopifyStoreId },
    });

    let attempts = 0;
    const sleepCalls: number[] = [];

    const mockShopifyFetch: typeof fetch = async () => {
      attempts += 1;
      if (attempts === 1) {
        return new Response('Too Many Requests', {
          status: 429,
          headers: { 'Retry-After': '1' },
        });
      }
      return new Response(
        JSON.stringify({ orders: [], customers: [] }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'X-Shopify-Shop-Api-Call-Limit': '10/40',
          },
        }
      );
    };

    const adapter = new ShopifyAdapter({
      fetchImpl: mockShopifyFetch,
      sleepImpl: async (ms) => {
        sleepCalls.push(ms);
      },
    });

    const updates = await adapter.fetchIncrementalUpdates(
      shopifyStore,
      '2026-11-28T00:00:00Z'
    );

    expect(updates.orders).toEqual([]);
    expect(updates.customers).toEqual([]);
    expect(attempts).toBeGreaterThanOrEqual(3); // 1st 429 + retry + parallel customers call
    expect(sleepCalls).toContain(1000);
  });
});
