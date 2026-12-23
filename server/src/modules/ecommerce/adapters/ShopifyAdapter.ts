import { withFetchTimeout } from '../../../infra/httpTimeout.js';
import {
  decryptEcommerceCredentials,
  type ShopifyCredentials,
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

export interface ShopifyAdapterOptions {
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  maxRetries?: number;
  apiVersion?: string;
}

const DEFAULT_SHOPIFY_API_VERSION = '2025-01';
const DEFAULT_SLEEP = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function normalizeShopifyDomain(storeUrl: string): string {
  const cleaned = (storeUrl || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  if (!cleaned) {
    throw new Error('Shopify storeUrl is required.');
  }
  return cleaned;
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

export class ShopifyAdapter implements EcommercePlatformAdapter {
  public readonly platform = 'SHOPIFY' as const;
  private readonly fetchImpl: typeof fetch;
  private readonly sleepImpl: (ms: number) => Promise<void>;
  private readonly maxRetries: number;
  private readonly apiVersion: string;

  constructor(options?: ShopifyAdapterOptions) {
    this.fetchImpl = options?.fetchImpl || globalThis.fetch.bind(globalThis);
    this.sleepImpl = options?.sleepImpl || DEFAULT_SLEEP;
    this.maxRetries = options?.maxRetries ?? 3;
    this.apiVersion = options?.apiVersion || DEFAULT_SHOPIFY_API_VERSION;
  }

  /**
   * Verify `X-Shopify-Hmac-Sha256` (base64 HMAC-SHA256 against the exact raw request buffer).
   */
  public verifyWebhookSignature(
    rawBody: Buffer,
    headers: Record<string, string>,
    secret: string
  ): boolean {
    const signature = getHeaderIgnoreCase(headers, 'x-shopify-hmac-sha256');
    return verifyHmacSha256Base64(rawBody, signature, secret);
  }

  public normalizeCustomer(rawPayload: unknown): NormalizedCustomer {
    const raw = (rawPayload || {}) as Record<string, any>;
    const defaultAddress = (raw.default_address || raw.addresses?.[0] || {}) as Record<string, any>;

    const emailMarketingState = raw.email_marketing_consent?.state;
    const marketingOptIn =
      typeof emailMarketingState === 'string'
        ? emailMarketingState.toLowerCase() === 'subscribed'
        : typeof raw.accepts_marketing === 'boolean'
          ? raw.accepts_marketing
          : undefined;

    return {
      externalId: String(raw.id ?? raw.admin_graphql_api_id ?? ''),
      email: (trimOrUndefined(raw.email) || '').toLowerCase(),
      firstName: trimOrUndefined(raw.first_name) || trimOrUndefined(defaultAddress.first_name),
      lastName: trimOrUndefined(raw.last_name) || trimOrUndefined(defaultAddress.last_name),
      phone: trimOrUndefined(raw.phone) || trimOrUndefined(defaultAddress.phone),
      company: trimOrUndefined(defaultAddress.company) || trimOrUndefined(raw.company),
      marketingOptIn,
      ordersCount: raw.orders_count !== undefined ? toNumber(raw.orders_count, 0) : undefined,
      totalSpent: raw.total_spent !== undefined ? toNumber(raw.total_spent, 0) : undefined,
      address: {
        street: [trimOrUndefined(defaultAddress.address1), trimOrUndefined(defaultAddress.address2)]
          .filter(Boolean)
          .join(', ') || undefined,
        city: trimOrUndefined(defaultAddress.city),
        state: trimOrUndefined(defaultAddress.province),
        postalCode: trimOrUndefined(defaultAddress.zip),
        country: trimOrUndefined(defaultAddress.country),
      },
      updatedAt: trimOrUndefined(raw.updated_at) || trimOrUndefined(raw.created_at),
      raw: rawPayload,
    };
  }

  public normalizeOrder(rawPayload: unknown): NormalizedOrder {
    const raw = (rawPayload || {}) as Record<string, any>;
    const rawItems: Record<string, any>[] = Array.isArray(raw.line_items) ? raw.line_items : [];

    const lineItems: NormalizedOrderLineItem[] = rawItems.map((item, idx) => {
      const qty = Math.max(1, toNumber(item.quantity, 1));
      const unitPrice = toNumber(item.price, 0);
      const taxLines: Record<string, any>[] = Array.isArray(item.tax_lines) ? item.tax_lines : [];
      const taxAmount = taxLines.reduce((acc, tl) => acc + toNumber(tl.price, 0), 0);

      const props: Record<string, any>[] = Array.isArray(item.properties) ? item.properties : [];
      const hasServiceProp = props.some((p) =>
        /service|install|custom|consult|deliverable/i.test(`${p?.name || ''} ${p?.value || ''}`)
      );
      const skuStr = trimOrUndefined(item.sku) || '';
      const requiresServiceDelivery =
        item.requires_shipping === false ||
        hasServiceProp ||
        /^(SVC|SERV|CUSTOM)-/i.test(skuStr);

      return {
        externalId: String(item.id ?? idx + 1),
        externalProductId: item.product_id ? String(item.product_id) : undefined,
        externalVariantId: item.variant_id ? String(item.variant_id) : undefined,
        sku: skuStr || undefined,
        name: trimOrUndefined(item.title) || trimOrUndefined(item.name) || 'Shopify Line Item',
        quantity: qty,
        unitPrice,
        totalPrice: toNumber(item.total_price, unitPrice * qty),
        taxAmount,
        requiresServiceDelivery,
      };
    });

    let customer: NormalizedCustomer | undefined;
    if (raw.customer && typeof raw.customer === 'object') {
      customer = this.normalizeCustomer({
        ...raw.customer,
        email: raw.customer.email || raw.email || raw.contact_email,
        phone: raw.customer.phone || raw.phone || raw.billing_address?.phone,
        default_address: raw.customer.default_address || raw.billing_address || raw.shipping_address,
      });
    } else if (raw.email || raw.contact_email) {
      const billing = (raw.billing_address || raw.shipping_address || {}) as Record<string, any>;
      customer = {
        externalId: String(raw.email || raw.contact_email).toLowerCase(),
        email: String(raw.email || raw.contact_email).trim().toLowerCase(),
        firstName: trimOrUndefined(billing.first_name),
        lastName: trimOrUndefined(billing.last_name),
        phone: trimOrUndefined(raw.phone) || trimOrUndefined(billing.phone),
        company: trimOrUndefined(billing.company),
        marketingOptIn: typeof raw.buyer_accepts_marketing === 'boolean' ? raw.buyer_accepts_marketing : undefined,
        address: {
          street: trimOrUndefined(billing.address1),
          city: trimOrUndefined(billing.city),
          state: trimOrUndefined(billing.province),
          postalCode: trimOrUndefined(billing.zip),
          country: trimOrUndefined(billing.country),
        },
        updatedAt: trimOrUndefined(raw.updated_at),
      };
    }

    const financialStatus = (trimOrUndefined(raw.financial_status) || 'pending').toLowerCase();
    const tags =
      typeof raw.tags === 'string'
        ? raw.tags
            .split(',')
            .map((t: string) => t.trim())
            .filter(Boolean)
        : Array.isArray(raw.tags)
          ? raw.tags.map(String)
          : [];

    const totalAmount = toNumber(raw.current_total_price ?? raw.total_price, 0);
    const taxTotal = toNumber(raw.current_total_tax ?? raw.total_tax, 0);
    const subtotal = toNumber(
      raw.current_subtotal_price ?? raw.subtotal_price,
      Math.max(0, totalAmount - taxTotal)
    );

    return {
      externalId: String(raw.id ?? ''),
      orderNumber: String(raw.name || raw.order_number || raw.id || ''),
      status: raw.cancelled_at ? 'cancelled' : financialStatus === 'paid' ? 'paid' : 'open',
      financialStatus,
      fulfillmentStatus: trimOrUndefined(raw.fulfillment_status) || 'unfulfilled',
      currency: (trimOrUndefined(raw.currency) || 'ZAR').toUpperCase(),
      subtotal,
      taxTotal,
      totalAmount,
      taxInclusive: raw.taxes_included !== false,
      paidAt: financialStatus === 'paid' ? trimOrUndefined(raw.processed_at) || trimOrUndefined(raw.updated_at) : undefined,
      updatedAt: trimOrUndefined(raw.updated_at) || trimOrUndefined(raw.created_at),
      customer,
      lineItems,
      note: trimOrUndefined(raw.note),
      tags,
      raw: rawPayload,
    };
  }

  public normalizeProduct(rawPayload: unknown): NormalizedProduct {
    const raw = (rawPayload || {}) as Record<string, any>;
    const firstVariant = Array.isArray(raw.variants) && raw.variants.length > 0 ? raw.variants[0] : raw;
    const isService =
      firstVariant.requires_shipping === false ||
      /service/i.test(String(raw.product_type || ''));

    return {
      externalId: String(raw.id ?? ''),
      externalVariantId: firstVariant?.id ? String(firstVariant.id) : undefined,
      sku: trimOrUndefined(firstVariant?.sku) || `SHOPIFY-${raw.id ?? 'UNKNOWN'}`,
      name: trimOrUndefined(raw.title) || trimOrUndefined(raw.name) || 'Untitled Product',
      description: trimOrUndefined(raw.body_html) || trimOrUndefined(raw.description),
      unitPrice: toNumber(firstVariant?.price, 0),
      inventoryQty: Math.trunc(toNumber(firstVariant?.inventory_quantity, 0)),
      type: isService ? 'service' : 'product',
      isActive: (raw.status || 'active').toLowerCase() === 'active',
      category: trimOrUndefined(raw.product_type),
      updatedAt: trimOrUndefined(raw.updated_at),
      raw: rawPayload,
    };
  }

  /**
   * Rate-limit-aware Shopify REST/GraphQL request wrapper.
   * Respects `X-Shopify-Shop-Api-Call-Limit` bucket saturation and `Retry-After` on HTTP 429.
   */
  public async shopifyRequest<T = any>(
    store: EcommerceStoreContext,
    path: string,
    init?: RequestInit
  ): Promise<T> {
    const creds = decryptEcommerceCredentials<ShopifyCredentials>(store.encryptedCredentials);
    const domain = normalizeShopifyDomain(store.storeUrl);
    const version = creds.apiVersion || this.apiVersion;
    const url = path.startsWith('http')
      ? path
      : `https://${domain}/admin/api/${version}${path.startsWith('/') ? path : `/${path}`}`;

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const response = await this.fetchImpl(
        url,
        withFetchTimeout({
          ...init,
          headers: {
            'Content-Type': 'application/json',
            'X-Shopify-Access-Token': creds.accessToken,
            ...(init?.headers || {}),
          },
        })
      );

      // Handle HTTP 429 Too Many Requests using Retry-After header
      if (response.status === 429) {
        const retryAfterRaw = response.headers.get('retry-after');
        const retrySeconds = retryAfterRaw ? Number(retryAfterRaw) : Math.pow(2, attempt + 1);
        const waitMs = Math.max(250, (Number.isFinite(retrySeconds) ? retrySeconds : 2) * 1000);
        if (attempt < this.maxRetries) {
          await this.sleepImpl(waitMs);
          continue;
        }
        throw new Error(`Shopify API rate limit exceeded (HTTP 429) on ${path}`);
      }

      // Respect leaky-bucket header `X-Shopify-Shop-Api-Call-Limit: 36/40`
      const callLimitHeader = response.headers.get('x-shopify-shop-api-call-limit');
      if (callLimitHeader && callLimitHeader.includes('/')) {
        const [usedStr, maxStr] = callLimitHeader.split('/');
        const used = Number(usedStr);
        const max = Number(maxStr);
        if (Number.isFinite(used) && Number.isFinite(max) && max > 0 && used / max >= 0.85) {
          await this.sleepImpl(500);
        }
      }

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        lastError = new Error(
          `Shopify API error ${response.status} on ${path}: ${errText || response.statusText}`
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

    throw lastError || new Error(`Shopify API request failed for ${path}`);
  }

  public async pushInventoryLevel(
    store: EcommerceStoreContext,
    externalProductId: string,
    externalVariantId: string | null | undefined,
    quantity: number
  ): Promise<void> {
    const creds = decryptEcommerceCredentials<ShopifyCredentials>(store.encryptedCredentials);
    let inventoryItemId = externalVariantId || externalProductId;

    // Resolve variant -> inventory_item_id when a variant ID is supplied
    if (externalVariantId) {
      try {
        const variantRes = await this.shopifyRequest<{ variant?: { inventory_item_id?: number } }>(
          store,
          `/variants/${externalVariantId}.json`,
          { method: 'GET' }
        );
        if (variantRes?.variant?.inventory_item_id) {
          inventoryItemId = String(variantRes.variant.inventory_item_id);
        }
      } catch {
        // Fallback to supplied identifier if already an inventory_item_id
      }
    }

    let locationId = creds.locationId;
    if (!locationId) {
      const locRes = await this.shopifyRequest<{ locations?: Array<{ id: number; active?: boolean }> }>(
        store,
        '/locations.json',
        { method: 'GET' }
      );
      const activeLoc = locRes.locations?.find((l) => l.active !== false) || locRes.locations?.[0];
      if (!activeLoc?.id) {
        throw new Error('No active Shopify inventory location found.');
      }
      locationId = String(activeLoc.id);
    }

    await this.shopifyRequest(store, '/inventory_levels/set.json', {
      method: 'POST',
      body: JSON.stringify({
        location_id: Number(locationId),
        inventory_item_id: Number(inventoryItemId),
        available: Math.max(0, Math.trunc(quantity)),
      }),
    });
  }

  public async fetchIncrementalUpdates(
    store: EcommerceStoreContext,
    sinceIso: string
  ): Promise<IncrementalSyncResult> {
    const encodedSince = encodeURIComponent(sinceIso);

    const [ordersRes, customersRes] = await Promise.all([
      this.shopifyRequest<{ orders?: unknown[] }>(
        store,
        `/orders.json?status=any&limit=250&updated_at_min=${encodedSince}`,
        { method: 'GET' }
      ),
      this.shopifyRequest<{ customers?: unknown[] }>(
        store,
        `/customers.json?limit=250&updated_at_min=${encodedSince}`,
        { method: 'GET' }
      ),
    ]);

    return {
      orders: (ordersRes.orders || []).map((o) => this.normalizeOrder(o)),
      customers: (customersRes.customers || []).map((c) => this.normalizeCustomer(c)),
    };
  }
}

export default ShopifyAdapter;
