import { withFetchTimeout } from '../../../infra/httpTimeout.js';
import {
  decryptEcommerceCredentials,
  type WooCommerceCredentials,
} from '../ecommerceCrypto.js';
import {
  type EcommercePlatformAdapter,
  type EcommerceStoreContext,
  type IncrementalSyncResult,
  type NormalizedCustomer,
  type NormalizedOrder,
  type NormalizedOrderLineItem,
  type NormalizedProduct,
  getHeaderIgnoreCase,
  verifyHmacSha256Base64,
} from './EcommercePlatformAdapter.js';

export interface WooCommerceAdapterOptions {
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  maxRetries?: number;
}

export interface WooBatchInventoryItem {
  externalProductId: string;
  quantity: number;
  sku?: string;
}

const DEFAULT_SLEEP = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function ensureHttpsWooBaseUrl(storeUrl: string): string {
  const trimmed = (storeUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    throw new Error('WooCommerce storeUrl is required.');
  }
  if (/^http:\/\//i.test(trimmed)) {
    throw new Error('WooCommerce Basic Auth requires HTTPS (TLS). Plain HTTP store URLs are rejected.');
  }
  const withScheme = /^https:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return withScheme;
}

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function trimOrUndefined(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function findMetaValue(metaData: unknown, keyPattern: RegExp): unknown {
  if (!Array.isArray(metaData)) return undefined;
  const found = metaData.find(
    (entry: any) => typeof entry?.key === 'string' && keyPattern.test(entry.key)
  );
  return found?.value;
}

export class WooCommerceAdapter implements EcommercePlatformAdapter {
  public readonly platform = 'WOOCOMMERCE' as const;
  private readonly fetchImpl: typeof fetch;
  private readonly sleepImpl: (ms: number) => Promise<void>;
  private readonly maxRetries: number;

  constructor(options?: WooCommerceAdapterOptions) {
    this.fetchImpl = options?.fetchImpl || globalThis.fetch.bind(globalThis);
    this.sleepImpl = options?.sleepImpl || DEFAULT_SLEEP;
    this.maxRetries = options?.maxRetries ?? 3;
  }

  /**
   * Verify `X-WC-Webhook-Signature` (base64 HMAC-SHA256 against the exact raw request buffer).
   */
  public verifyWebhookSignature(
    rawBody: Buffer,
    headers: Record<string, string>,
    secret: string
  ): boolean {
    const signature = getHeaderIgnoreCase(headers, 'x-wc-webhook-signature');
    return verifyHmacSha256Base64(rawBody, signature, secret);
  }

  public normalizeCustomer(rawPayload: unknown): NormalizedCustomer {
    const raw = (rawPayload || {}) as Record<string, any>;
    const billing = (raw.billing || {}) as Record<string, any>;
    const shipping = (raw.shipping || {}) as Record<string, any>;

    const metaOptIn = findMetaValue(raw.meta_data, /marketing|newsletter|opt_?in/i);
    const marketingOptIn =
      typeof metaOptIn === 'boolean'
        ? metaOptIn
        : typeof metaOptIn === 'string'
          ? ['yes', 'true', '1', 'subscribed'].includes(metaOptIn.toLowerCase())
          : undefined;

    return {
      externalId: String(raw.id ?? raw.email ?? ''),
      email: (trimOrUndefined(raw.email) || trimOrUndefined(billing.email) || '').toLowerCase(),
      firstName:
        trimOrUndefined(raw.first_name) ||
        trimOrUndefined(billing.first_name) ||
        trimOrUndefined(shipping.first_name),
      lastName:
        trimOrUndefined(raw.last_name) ||
        trimOrUndefined(billing.last_name) ||
        trimOrUndefined(shipping.last_name),
      phone: trimOrUndefined(billing.phone) || trimOrUndefined(raw.phone),
      company: trimOrUndefined(billing.company) || trimOrUndefined(shipping.company),
      marketingOptIn,
      ordersCount: raw.orders_count !== undefined ? toNumber(raw.orders_count, 0) : undefined,
      totalSpent: raw.total_spent !== undefined ? toNumber(raw.total_spent, 0) : undefined,
      address: {
        street: [trimOrUndefined(billing.address_1), trimOrUndefined(billing.address_2)]
          .filter(Boolean)
          .join(', ') || undefined,
        city: trimOrUndefined(billing.city),
        state: trimOrUndefined(billing.state),
        postalCode: trimOrUndefined(billing.postcode),
        country: trimOrUndefined(billing.country),
      },
      updatedAt: trimOrUndefined(raw.date_modified_gmt) || trimOrUndefined(raw.date_modified),
      raw: rawPayload,
    };
  }

  public normalizeOrder(rawPayload: unknown): NormalizedOrder {
    const raw = (rawPayload || {}) as Record<string, any>;
    const billing = (raw.billing || {}) as Record<string, any>;
    const rawItems: Record<string, any>[] = Array.isArray(raw.line_items) ? raw.line_items : [];

    const lineItems: NormalizedOrderLineItem[] = rawItems.map((item, idx) => {
      const qty = Math.max(1, toNumber(item.quantity, 1));
      const total = toNumber(item.total, 0);
      const unitPrice = toNumber(item.price, qty > 0 ? total / qty : total);
      const taxAmount = toNumber(item.total_tax, 0);
      const skuStr = trimOrUndefined(item.sku) || '';

      const metaService = findMetaValue(item.meta_data, /service|install|custom|virtual/i);
      const requiresServiceDelivery =
        Boolean(metaService) ||
        item.virtual === true ||
        /^(SVC|SERV|CUSTOM)-/i.test(skuStr);

      return {
        externalId: String(item.id ?? idx + 1),
        externalProductId: item.product_id ? String(item.product_id) : undefined,
        externalVariantId:
          item.variation_id && Number(item.variation_id) > 0
            ? String(item.variation_id)
            : undefined,
        sku: skuStr || undefined,
        name: trimOrUndefined(item.name) || 'WooCommerce Line Item',
        quantity: qty,
        unitPrice,
        totalPrice: total,
        taxAmount,
        requiresServiceDelivery,
      };
    });

    const billingEmail = (trimOrUndefined(billing.email) || '').toLowerCase();
    const metaOptIn = findMetaValue(raw.meta_data, /marketing|newsletter|opt_?in/i);
    const marketingOptIn =
      typeof metaOptIn === 'boolean'
        ? metaOptIn
        : typeof metaOptIn === 'string'
          ? ['yes', 'true', '1', 'subscribed'].includes(metaOptIn.toLowerCase())
          : undefined;

    const customer: NormalizedCustomer | undefined = billingEmail
      ? {
          externalId:
            raw.customer_id && Number(raw.customer_id) > 0
              ? String(raw.customer_id)
              : billingEmail,
          email: billingEmail,
          firstName: trimOrUndefined(billing.first_name),
          lastName: trimOrUndefined(billing.last_name),
          phone: trimOrUndefined(billing.phone),
          company: trimOrUndefined(billing.company),
          marketingOptIn,
          address: {
            street: [trimOrUndefined(billing.address_1), trimOrUndefined(billing.address_2)]
              .filter(Boolean)
              .join(', ') || undefined,
            city: trimOrUndefined(billing.city),
            state: trimOrUndefined(billing.state),
            postalCode: trimOrUndefined(billing.postcode),
            country: trimOrUndefined(billing.country),
          },
          updatedAt: trimOrUndefined(raw.date_modified_gmt) || trimOrUndefined(raw.date_modified),
        }
      : undefined;

    const rawStatus = (trimOrUndefined(raw.status) || 'pending').toLowerCase();
    const isPaid =
      Boolean(raw.date_paid || raw.date_paid_gmt) ||
      rawStatus === 'processing' ||
      rawStatus === 'completed';

    const financialStatus = isPaid
      ? 'paid'
      : rawStatus === 'refunded'
        ? 'refunded'
        : rawStatus === 'cancelled' || rawStatus === 'failed'
          ? 'voided'
          : 'pending';

    const totalAmount = toNumber(raw.total, 0);
    const taxTotal = toNumber(raw.total_tax, 0);
    const subtotal = Math.max(0, totalAmount - taxTotal);

    return {
      externalId: String(raw.id ?? ''),
      orderNumber: String(raw.number || raw.id || ''),
      status: rawStatus,
      financialStatus,
      fulfillmentStatus: rawStatus === 'completed' ? 'fulfilled' : 'unfulfilled',
      currency: (trimOrUndefined(raw.currency) || 'ZAR').toUpperCase(),
      subtotal,
      taxTotal,
      totalAmount,
      taxInclusive: raw.prices_include_tax !== false,
      paidAt:
        trimOrUndefined(raw.date_paid_gmt) ||
        trimOrUndefined(raw.date_paid) ||
        (isPaid ? trimOrUndefined(raw.date_modified_gmt) : undefined),
      updatedAt:
        trimOrUndefined(raw.date_modified_gmt) ||
        trimOrUndefined(raw.date_modified) ||
        trimOrUndefined(raw.date_created_gmt),
      customer,
      lineItems,
      note: trimOrUndefined(raw.customer_note),
      tags: [],
      raw: rawPayload,
    };
  }

  public normalizeProduct(rawPayload: unknown): NormalizedProduct {
    const raw = (rawPayload || {}) as Record<string, any>;
    const primaryCategory = Array.isArray(raw.categories) ? raw.categories[0]?.name : undefined;

    return {
      externalId: String(raw.id ?? ''),
      sku: trimOrUndefined(raw.sku) || `WC-${raw.id ?? 'UNKNOWN'}`,
      name: trimOrUndefined(raw.name) || 'Untitled WooCommerce Product',
      description: trimOrUndefined(raw.short_description) || trimOrUndefined(raw.description),
      unitPrice: toNumber(raw.price ?? raw.regular_price, 0),
      inventoryQty: Math.trunc(toNumber(raw.stock_quantity, 0)),
      type: raw.virtual === true ? 'service' : 'product',
      isActive: (raw.status || 'publish').toLowerCase() === 'publish',
      category: trimOrUndefined(primaryCategory),
      updatedAt: trimOrUndefined(raw.date_modified_gmt) || trimOrUndefined(raw.date_modified),
      raw: rawPayload,
    };
  }

  /**
   * Authenticated WooCommerce REST v3 request over TLS using Basic Auth.
   */
  public async wooRequest<T = any>(
    store: EcommerceStoreContext,
    endpointPath: string,
    init?: RequestInit
  ): Promise<T> {
    const creds = decryptEcommerceCredentials<WooCommerceCredentials>(store.encryptedCredentials);
    const baseUrl = ensureHttpsWooBaseUrl(store.storeUrl);
    const normalizedPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
    const url = `${baseUrl}/wp-json/wc/v3${normalizedPath}`;
    const basicToken = Buffer.from(
      `${creds.consumerKey}:${creds.consumerSecret}`,
      'utf8'
    ).toString('base64');

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const response = await this.fetchImpl(
        url,
        withFetchTimeout({
          ...init,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Basic ${basicToken}`,
            ...(init?.headers || {}),
          },
        })
      );

      if (response.status === 429) {
        const retryAfterRaw = response.headers.get('retry-after');
        const retrySeconds = retryAfterRaw ? Number(retryAfterRaw) : Math.pow(2, attempt + 1);
        const waitMs = Math.max(250, (Number.isFinite(retrySeconds) ? retrySeconds : 2) * 1000);
        if (attempt < this.maxRetries) {
          await this.sleepImpl(waitMs);
          continue;
        }
        throw new Error(`WooCommerce API rate limit exceeded (HTTP 429) on ${normalizedPath}`);
      }

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        lastError = new Error(
          `WooCommerce API error ${response.status} on ${normalizedPath}: ${errText || response.statusText}`
        );
        if (response.status >= 500 && attempt < this.maxRetries) {
          await this.sleepImpl(500 * Math.pow(2, attempt));
          continue;
        }
        throw lastError;
      }

      if (response.status === 204) {
        return {} as T;
      }

      return (await response.json()) as T;
    }

    throw lastError || new Error(`WooCommerce API request failed for ${normalizedPath}`);
  }

  /**
   * Batch SKU/stock updates via `/wp-json/wc/v3/products/batch`.
   */
  public async pushInventoryBatch(
    store: EcommerceStoreContext,
    items: WooBatchInventoryItem[]
  ): Promise<void> {
    if (items.length === 0) return;

    const updatePayload = items.map((item) => {
      const qty = Math.max(0, Math.trunc(item.quantity));
      return {
        id: Number(item.externalProductId),
        manage_stock: true,
        stock_quantity: qty,
        stock_status: qty > 0 ? 'instock' : 'outofstock',
        ...(item.sku ? { sku: item.sku } : {}),
      };
    });

    await this.wooRequest(store, '/products/batch', {
      method: 'POST',
      body: JSON.stringify({ update: updatePayload }),
    });
  }

  public async pushInventoryLevel(
    store: EcommerceStoreContext,
    externalProductId: string,
    externalVariantId: string | null | undefined,
    quantity: number
  ): Promise<void> {
    const qty = Math.max(0, Math.trunc(quantity));

    if (externalVariantId) {
      await this.wooRequest(
        store,
        `/products/${externalProductId}/variations/${externalVariantId}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            manage_stock: true,
            stock_quantity: qty,
            stock_status: qty > 0 ? 'instock' : 'outofstock',
          }),
        }
      );
      return;
    }

    await this.pushInventoryBatch(store, [
      { externalProductId, quantity: qty },
    ]);
  }

  public async fetchIncrementalUpdates(
    store: EcommerceStoreContext,
    sinceIso: string
  ): Promise<IncrementalSyncResult> {
    const encodedSince = encodeURIComponent(sinceIso);

    const [ordersRaw, customersRaw] = await Promise.all([
      this.wooRequest<unknown[]>(
        store,
        `/orders?modified_after=${encodedSince}&per_page=100`,
        { method: 'GET' }
      ),
      this.wooRequest<unknown[]>(
        store,
        `/customers?after=${encodedSince}&per_page=100`,
        { method: 'GET' }
      ),
    ]);

    return {
      orders: (Array.isArray(ordersRaw) ? ordersRaw : []).map((o) => this.normalizeOrder(o)),
      customers: (Array.isArray(customersRaw) ? customersRaw : []).map((c) =>
        this.normalizeCustomer(c)
      ),
    };
  }
}

export default WooCommerceAdapter;
