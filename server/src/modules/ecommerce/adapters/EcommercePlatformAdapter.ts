import crypto from 'node:crypto';

export type EcommercePlatform = 'SHOPIFY' | 'WOOCOMMERCE';
export type EcommerceSyncDirection = 'ONE_WAY_TO_CRM' | 'TWO_WAY_INVENTORY';
export type EcommerceEntityType = 'CUSTOMER' | 'PRODUCT' | 'ORDER';

export interface EcommerceStoreContext {
  id: string;
  tenantId: string;
  platform: string;
  storeName: string;
  storeUrl: string;
  encryptedCredentials: string;
  syncDirection: string;
  autoCreateInvoices: boolean;
  fulfillmentProjectTemplateId?: string | null;
  lastSyncedAt?: Date | null;
  isActive: boolean;
}

export interface NormalizedAddress {
  street?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface NormalizedCustomer {
  externalId: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  company?: string;
  marketingOptIn?: boolean;
  ordersCount?: number;
  totalSpent?: number;
  address?: NormalizedAddress;
  updatedAt?: string;
  raw?: unknown;
}

export interface NormalizedOrderLineItem {
  externalId: string;
  externalProductId?: string;
  externalVariantId?: string;
  sku?: string;
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  taxAmount: number;
  requiresServiceDelivery: boolean;
}

export interface NormalizedOrder {
  externalId: string;
  orderNumber: string;
  status: string;
  financialStatus: 'paid' | 'pending' | 'partially_paid' | 'refunded' | 'voided' | string;
  fulfillmentStatus?: string;
  currency: string;
  subtotal: number;
  taxTotal: number;
  totalAmount: number;
  taxInclusive: boolean;
  paidAt?: string;
  updatedAt?: string;
  customer?: NormalizedCustomer;
  lineItems: NormalizedOrderLineItem[];
  note?: string;
  tags?: string[];
  raw?: unknown;
}

export interface NormalizedProduct {
  externalId: string;
  externalVariantId?: string;
  sku: string;
  name: string;
  description?: string;
  unitPrice: number;
  inventoryQty: number;
  type: 'product' | 'service';
  isActive: boolean;
  category?: string;
  updatedAt?: string;
  raw?: unknown;
}

export interface IncrementalSyncResult {
  orders: NormalizedOrder[];
  customers: NormalizedCustomer[];
}

export interface EcommercePlatformAdapter {
  readonly platform: EcommercePlatform;

  verifyWebhookSignature(
    rawBody: Buffer,
    headers: Record<string, string>,
    secret: string
  ): boolean;

  normalizeCustomer(rawPayload: unknown): NormalizedCustomer;

  normalizeOrder(rawPayload: unknown): NormalizedOrder;

  normalizeProduct(rawPayload: unknown): NormalizedProduct;

  pushInventoryLevel(
    store: EcommerceStoreContext,
    externalProductId: string,
    externalVariantId: string | null | undefined,
    quantity: number
  ): Promise<void>;

  fetchIncrementalUpdates(
    store: EcommerceStoreContext,
    sinceIso: string
  ): Promise<IncrementalSyncResult>;
}

/**
 * Case-insensitive header lookup helper.
 */
export function getHeaderIgnoreCase(
  headers: Record<string, string | string[] | undefined>,
  targetName: string
): string | undefined {
  const lower = targetName.toLowerCase();
  for (const [key, value] of Object.entries(headers || {})) {
    if (key.toLowerCase() === lower) {
      if (Array.isArray(value)) return value[0];
      return value;
    }
  }
  return undefined;
}

/**
 * Timing-safe base64 HMAC-SHA256 verification against raw webhook request bytes.
 */
export function verifyHmacSha256Base64(
  rawBody: Buffer,
  providedSignature: string | undefined,
  secret: string
): boolean {
  if (!Buffer.isBuffer(rawBody) || !providedSignature || !secret) {
    return false;
  }

  const trimmedSig = providedSignature.trim();
  if (!trimmedSig) {
    return false;
  }

  const computedDigest = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('base64');

  const computedBuf = Buffer.from(computedDigest, 'utf8');
  const providedBuf = Buffer.from(trimmedSig, 'utf8');

  if (computedBuf.length !== providedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(computedBuf, providedBuf);
}

/**
 * Compute a deterministic SHA-256 sync hash for payload change detection / idempotency.
 */
export function computeSyncHash(payload: unknown): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(payload ?? {}), 'utf8')
    .digest('hex');
}
