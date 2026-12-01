import { Worker, Job } from 'bullmq';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/db.js';
import { createRedisConnection, getRedisClient } from '../config/redis.js';
import {
  QUEUE_NAMES,
  getEcommerceReconcileQueue,
  enqueueAccountingSyncJob,
  type EcommerceInboundJobPayload,
} from '../queues/index.js';
import { withTenantTx } from '../utils/tenantTx.js';
import { toTenantUuid } from '../utils/popiaTenantRls.js';
import {
  calculateSaVat,
  generateNextTaxInvoiceNumber,
  SA_STANDARD_VAT_RATE,
} from '../services/saTaxService.js';
import { broadcastToTenant } from '../socket.js';
import {
  createEcommerceAdapter,
  computeSyncHash,
  type EcommercePlatform,
  type EcommercePlatformAdapter,
  type EcommerceStoreContext,
  type NormalizedCustomer,
  type NormalizedOrder,
  type NormalizedProduct,
} from '../modules/ecommerce/index.js';

export interface RedisEchoStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode?: 'EX', duration?: number): Promise<unknown>;
  del?(key: string): Promise<unknown>;
}

// In-memory echo fallback when Redis is unreachable in local/offline tests
const localEchoFallback = new Map<string, number>();

export function buildEcommerceEchoKey(tenantId: string, externalId: string): string {
  return `tenant:${tenantId}:ecom:echo:${externalId}`;
}

/**
 * Mark an outbound E-Commerce mutation in Redis (`tenant:${tenantId}:ecom:echo:${externalId}`)
 * so the subsequent echoed webhook from Shopify/WooCommerce is safely skipped.
 */
export async function markOutboundEchoGuard(
  tenantId: string,
  externalId: string,
  ttlSeconds = 60,
  redisClient?: RedisEchoStore
): Promise<string> {
  const key = buildEcommerceEchoKey(tenantId, externalId);
  localEchoFallback.set(key, Date.now() + ttlSeconds * 1000);

  try {
    const client = redisClient || (getRedisClient() as unknown as RedisEchoStore);
    await client.set(key, '1', 'EX', ttlSeconds);
  } catch {
    // Redis offline: local fallback map still guards echo loops in-process
  }

  return key;
}

/**
 * Check whether an inbound webhook event corresponds to a recent outbound sync mutation.
 */
export async function hasOutboundEchoGuard(
  tenantId: string,
  externalId: string,
  redisClient?: RedisEchoStore
): Promise<boolean> {
  if (!externalId) return false;
  const key = buildEcommerceEchoKey(tenantId, externalId);

  try {
    const client = redisClient || (getRedisClient() as unknown as RedisEchoStore);
    const val = await client.get(key);
    if (val !== null && val !== undefined) {
      return true;
    }
  } catch {
    // Fall through to in-memory check when Redis is offline
  }

  const expiresAt = localEchoFallback.get(key);
  if (expiresAt !== undefined) {
    if (expiresAt > Date.now()) {
      return true;
    }
    localEchoFallback.delete(key);
  }

  return false;
}

export function clearLocalEchoFallback(): void {
  localEchoFallback.clear();
}

export interface OutboundInventoryPushOptions {
  adapter?: EcommercePlatformAdapter;
  redisClient?: RedisEchoStore;
  ttlSeconds?: number;
}

/**
 * Push an outbound inventory level update to Shopify or WooCommerce while setting
 * the Redis echo-loop guard key beforehand.
 */
export async function pushInventoryWithEchoGuard(
  store: EcommerceStoreContext,
  tenantId: string,
  externalProductId: string,
  externalVariantId: string | null | undefined,
  quantity: number,
  options?: OutboundInventoryPushOptions
): Promise<{ echoKey: string; pushed: boolean }> {
  const startedAt = Date.now();
  const tenantUuid = toTenantUuid(tenantId);
  const adapter = options?.adapter || createEcommerceAdapter(store.platform);

  const echoKey = await markOutboundEchoGuard(
    tenantId,
    externalProductId,
    options?.ttlSeconds ?? 60,
    options?.redisClient
  );
  if (externalVariantId && externalVariantId !== externalProductId) {
    await markOutboundEchoGuard(
      tenantId,
      externalVariantId,
      options?.ttlSeconds ?? 60,
      options?.redisClient
    );
  }

  try {
    await adapter.pushInventoryLevel(store, externalProductId, externalVariantId, quantity);

    await withTenantTx(tenantId, async (tx) => {
      await tx.ecommerceSyncLog.create({
        data: {
          tenantId: tenantUuid,
          storeId: store.id,
          direction: 'OUTBOUND',
          topic: 'inventory/update',
          externalId: externalProductId,
          status: 'SUCCESS',
          latencyMs: Date.now() - startedAt,
        },
      });
    });

    return { echoKey, pushed: true };
  } catch (err: any) {
    await withTenantTx(tenantId, async (tx) => {
      await tx.ecommerceSyncLog.create({
        data: {
          tenantId: tenantUuid,
          storeId: store.id,
          direction: 'OUTBOUND',
          topic: 'inventory/update',
          externalId: externalProductId,
          status: 'FAILED',
          errorMessage: err.message || 'Outbound inventory push failed',
          latencyMs: Date.now() - startedAt,
        },
      });
    });
    throw err;
  }
}

function nonEmpty(value: string | null | undefined): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Preserve non-empty CRM values; only fill blank CRM fields from incoming store values.
 */
function preserveExistingField(
  existingValue: string | null | undefined,
  incomingValue: string | null | undefined
): string | undefined {
  if (nonEmpty(existingValue)) {
    return existingValue!;
  }
  return nonEmpty(incomingValue);
}

async function resolveDefaultTenantUserId(
  tx: Prisma.TransactionClient,
  tenantId: string
): Promise<string> {
  const admin = await tx.user.findFirst({
    where: { tenantId },
    orderBy: [{ isTenantAdmin: 'desc' }, { createdAt: 'asc' }],
    select: { id: true },
  });
  if (!admin) {
    throw new Error(`No user found in tenant "${tenantId}" to own synced E-Commerce records.`);
  }
  return admin.id;
}

async function upsertCustomerInTx(
  tx: Prisma.TransactionClient,
  params: {
    tenantId: string;
    tenantUuid: string;
    store: EcommerceStoreContext;
    customer: NormalizedCustomer;
    ownerUserId: string;
    orderAmountDelta?: number;
    incrementOrderCount?: boolean;
    sourceIp?: string;
  }
): Promise<{ contactId: string; accountId: string; created: boolean }> {
  const { tenantId, tenantUuid, store, customer, ownerUserId } = params;
  const normalizedEmail = (customer.email || '').trim().toLowerCase();
  if (!normalizedEmail) {
    throw new Error('Cannot upsert E-Commerce customer without an email address.');
  }

  const existingContact = await tx.contact.findFirst({
    where: {
      tenantId,
      email: { equals: normalizedEmail, mode: 'insensitive' },
    },
  });

  const nowIso = new Date().toISOString();
  let contactId: string;
  let accountId: string;
  let created = false;

  if (existingContact) {
    accountId = existingContact.accountId;
    const prevCustom = ((existingContact.customFields as Record<string, any>) || {});
    const prevOrdersCount = Number(prevCustom.ecommerceOrderCount || 0);
    const prevLtv = Number(prevCustom.ecommerceLtv || 0);

    const nextOrdersCount =
      customer.ordersCount !== undefined
        ? Math.max(prevOrdersCount, customer.ordersCount)
        : params.incrementOrderCount
          ? prevOrdersCount + 1
          : prevOrdersCount;

    const nextLtv =
      customer.totalSpent !== undefined
        ? Math.max(prevLtv, customer.totalSpent)
        : params.orderAmountDelta
          ? Number((prevLtv + params.orderAmountDelta).toFixed(2))
          : prevLtv;

    const updated = await tx.contact.update({
      where: { id: existingContact.id },
      data: {
        // Never overwrite non-empty CRM fields with blank store values
        firstName: preserveExistingField(existingContact.firstName, customer.firstName) || existingContact.firstName,
        lastName: preserveExistingField(existingContact.lastName, customer.lastName) || existingContact.lastName,
        phone: preserveExistingField(existingContact.phone, customer.phone),
        mailingStreet: preserveExistingField(existingContact.mailingStreet, customer.address?.street),
        mailingCity: preserveExistingField(existingContact.mailingCity, customer.address?.city),
        mailingState: preserveExistingField(existingContact.mailingState, customer.address?.state),
        mailingPostalCode: preserveExistingField(
          existingContact.mailingPostalCode,
          customer.address?.postalCode
        ),
        mailingCountry: preserveExistingField(existingContact.mailingCountry, customer.address?.country),
        customFields: {
          ...prevCustom,
          ecommercePlatform: store.platform,
          ecommerceStoreId: store.id,
          ecommerceExternalId: customer.externalId || prevCustom.ecommerceExternalId,
          ecommerceOrderCount: nextOrdersCount,
          ecommerceLtv: nextLtv,
          ecommerceLastSyncedAt: nowIso,
        } as Prisma.InputJsonValue,
      },
    });
    contactId = updated.id;
  } else {
    const firstName = nonEmpty(customer.firstName) || normalizedEmail.split('@')[0] || 'Store';
    const lastName = nonEmpty(customer.lastName) || 'Customer';
    const accountName =
      nonEmpty(customer.company) || `${firstName} ${lastName} (${store.storeName})`;

    let account = await tx.account.findFirst({
      where: {
        tenantId,
        accountName: { equals: accountName, mode: 'insensitive' },
      },
      select: { id: true },
    });

    if (!account) {
      const accountCount = await tx.account.count({ where: { tenantId } });
      account = await tx.account.create({
        data: {
          tenantId,
          accountNumber: `ACC-EC-${String(accountCount + 1).padStart(4, '0')}`,
          accountName,
          email: normalizedEmail,
          primaryPhone: nonEmpty(customer.phone),
          accountType: 'customer',
          billingStreet: nonEmpty(customer.address?.street),
          billingCity: nonEmpty(customer.address?.city),
          billingState: nonEmpty(customer.address?.state),
          billingPostalCode: nonEmpty(customer.address?.postalCode),
          billingCountry: nonEmpty(customer.address?.country),
          assignedUserId: ownerUserId,
          createdById: ownerUserId,
        },
        select: { id: true },
      });
    }

    accountId = account.id;
    const contactCount = await tx.contact.count({ where: { tenantId } });
    const initialLtv =
      customer.totalSpent !== undefined
        ? customer.totalSpent
        : params.orderAmountDelta || 0;
    const initialOrderCount =
      customer.ordersCount !== undefined
        ? customer.ordersCount
        : params.incrementOrderCount
          ? 1
          : 0;

    const createdContact = await tx.contact.create({
      data: {
        tenantId,
        contactNumber: `CON-EC-${String(contactCount + 1).padStart(4, '0')}`,
        firstName,
        lastName,
        accountId,
        email: normalizedEmail,
        phone: nonEmpty(customer.phone),
        mailingStreet: nonEmpty(customer.address?.street),
        mailingCity: nonEmpty(customer.address?.city),
        mailingState: nonEmpty(customer.address?.state),
        mailingPostalCode: nonEmpty(customer.address?.postalCode),
        mailingCountry: nonEmpty(customer.address?.country),
        isPrimaryContact: true,
        assignedUserId: ownerUserId,
        createdById: ownerUserId,
        customFields: {
          ecommercePlatform: store.platform,
          ecommerceStoreId: store.id,
          ecommerceExternalId: customer.externalId,
          ecommerceOrderCount: initialOrderCount,
          ecommerceLtv: Number(initialLtv.toFixed(2)),
          ecommerceLastSyncedAt: nowIso,
        } as Prisma.InputJsonValue,
      },
    });
    contactId = createdContact.id;
    created = true;
  }

  // Record marketing opt-in preference in POPIA Consent Ledger when explicitly provided
  if (typeof customer.marketingOptIn === 'boolean') {
    const existingConsent = await tx.popiaConsentRecord.findFirst({
      where: {
        tenantId: tenantUuid,
        subjectType: 'contact',
        subjectId: contactId,
        purpose: 'marketing',
      },
      orderBy: { capturedAt: 'desc' },
    });

    if (!existingConsent || existingConsent.granted !== customer.marketingOptIn) {
      await tx.popiaConsentRecord.create({
        data: {
          tenantId: tenantUuid,
          subjectType: 'contact',
          subjectId: contactId,
          purpose: 'marketing',
          lawfulBasis: 'consent',
          granted: customer.marketingOptIn,
          withdrawnAt: customer.marketingOptIn ? null : new Date(),
          sourceIp: params.sourceIp,
          evidenceUrl: store.storeUrl,
        },
      });
    }
  }

  // Upsert EcommerceEntityMap for CUSTOMER
  if (customer.externalId) {
    await tx.ecommerceEntityMap.upsert({
      where: {
        storeId_entityType_externalId: {
          storeId: store.id,
          entityType: 'CUSTOMER',
          externalId: customer.externalId,
        },
      },
      create: {
        tenantId: tenantUuid,
        storeId: store.id,
        entityType: 'CUSTOMER',
        externalId: customer.externalId,
        internalId: contactId,
        lastExternalUpdatedAt: customer.updatedAt ? new Date(customer.updatedAt) : new Date(),
        syncHash: computeSyncHash({
          email: normalizedEmail,
          firstName: customer.firstName,
          lastName: customer.lastName,
          phone: customer.phone,
          marketingOptIn: customer.marketingOptIn,
        }),
      },
      update: {
        internalId: contactId,
        lastExternalUpdatedAt: customer.updatedAt ? new Date(customer.updatedAt) : new Date(),
        syncHash: computeSyncHash({
          email: normalizedEmail,
          firstName: customer.firstName,
          lastName: customer.lastName,
          phone: customer.phone,
          marketingOptIn: customer.marketingOptIn,
        }),
      },
    });
  }

  return { contactId, accountId, created };
}

async function upsertProductInTx(
  tx: Prisma.TransactionClient,
  params: {
    tenantId: string;
    tenantUuid: string;
    store: EcommerceStoreContext;
    product: NormalizedProduct;
  }
): Promise<{ productId: string; created: boolean }> {
  const { tenantId, tenantUuid, store, product } = params;

  const existingMap = await tx.ecommerceEntityMap.findUnique({
    where: {
      storeId_entityType_externalId: {
        storeId: store.id,
        entityType: 'PRODUCT',
        externalId: product.externalId,
      },
    },
  });

  let existingProduct = existingMap
    ? await tx.productOrService.findFirst({
        where: { id: existingMap.internalId, tenantId },
      })
    : await tx.productOrService.findFirst({
        where: { tenantId, sku: product.sku },
      });

  let productId: string;
  let created = false;

  if (existingProduct) {
    const updated = await tx.productOrService.update({
      where: { id: existingProduct.id },
      data: {
        name: nonEmpty(product.name) || existingProduct.name,
        description: preserveExistingField(existingProduct.description, product.description),
        unitPrice: product.unitPrice,
        inventoryQty: product.inventoryQty,
        isActive: product.isActive,
        category: preserveExistingField(existingProduct.category, product.category),
      },
    });
    productId = updated.id;
  } else {
    const createdProduct = await tx.productOrService.create({
      data: {
        tenantId,
        type: product.type,
        sku: product.sku,
        name: product.name,
        description: product.description,
        unitPrice: product.unitPrice,
        taxRatePercent: 15,
        inventoryQty: product.inventoryQty,
        isActive: product.isActive,
        category: product.category,
      },
    });
    productId = createdProduct.id;
    created = true;
  }

  await tx.ecommerceEntityMap.upsert({
    where: {
      storeId_entityType_externalId: {
        storeId: store.id,
        entityType: 'PRODUCT',
        externalId: product.externalId,
      },
    },
    create: {
      tenantId: tenantUuid,
      storeId: store.id,
      entityType: 'PRODUCT',
      externalId: product.externalId,
      internalId: productId,
      lastExternalUpdatedAt: product.updatedAt ? new Date(product.updatedAt) : new Date(),
      syncHash: computeSyncHash({
        sku: product.sku,
        unitPrice: product.unitPrice,
        inventoryQty: product.inventoryQty,
      }),
    },
    update: {
      internalId: productId,
      lastExternalUpdatedAt: product.updatedAt ? new Date(product.updatedAt) : new Date(),
      syncHash: computeSyncHash({
        sku: product.sku,
        unitPrice: product.unitPrice,
        inventoryQty: product.inventoryQty,
      }),
    },
  });

  return { productId, created };
}

export interface ProcessEcommerceInboundResult {
  status: 'SUCCESS' | 'FAILED' | 'SKIPPED_ECHO';
  skippedEcho?: boolean;
  entityType?: 'CUSTOMER' | 'PRODUCT' | 'ORDER';
  contactId?: string;
  accountId?: string;
  dealId?: string;
  taxInvoiceId?: string;
  fulfillmentTaskId?: string;
  productId?: string;
  idempotentReplay?: boolean;
}

export interface ProcessEcommerceInboundOptions {
  adapter?: EcommercePlatformAdapter;
  redisClient?: RedisEchoStore;
  enqueueAccountingSync?: typeof enqueueAccountingSyncJob;
  emitSocketEvent?: typeof broadcastToTenant;
}

/**
 * Core inbound E-Commerce webhook/reconciliation processor executed inside `withTenantTx`.
 * Implements Redis Echo Guard, non-destructive Contact upsert + POPIA consent logging,
 * idempotent Deal + SARS 15% VAT TaxInvoice generation, PM 360 fulfillment Task hook,
 * and Socket.io `ecommerce:order_synced` broadcast.
 */
export async function processEcommerceInboundEvent(
  jobData: EcommerceInboundJobPayload,
  options?: ProcessEcommerceInboundOptions
): Promise<ProcessEcommerceInboundResult> {
  const startedAt = Date.now();
  const { tenantId, storeId, platform, topic, payload } = jobData;
  const tenantUuid = toTenantUuid(tenantId);
  const adapter = options?.adapter || createEcommerceAdapter(platform);
  const enqueueAccounting = options?.enqueueAccountingSync || enqueueAccountingSyncJob;
  const emitSocket = options?.emitSocketEvent || broadcastToTenant;

  const rawRecord = (payload || {}) as Record<string, any>;
  const externalId =
    jobData.externalId ||
    (rawRecord.id !== undefined && rawRecord.id !== null ? String(rawRecord.id) : '');

  // 1. Echo Guard check via Redis `tenant:${tenantId}:ecom:echo:${externalId}`
  if (externalId && (await hasOutboundEchoGuard(tenantId, externalId, options?.redisClient))) {
    await withTenantTx(tenantId, async (tx) => {
      await tx.ecommerceSyncLog.create({
        data: {
          tenantId: tenantUuid,
          storeId,
          direction: 'INBOUND',
          topic,
          externalId,
          status: 'SKIPPED_ECHO',
          latencyMs: Date.now() - startedAt,
        },
      });
    });

    return { status: 'SKIPPED_ECHO', skippedEcho: true };
  }

  let accountingSyncPayload: Parameters<typeof enqueueAccountingSyncJob>[0] | null = null;
  let socketBroadcastPayload: Record<string, unknown> | null = null;

  try {
    const result = await withTenantTx(tenantId, async (tx) => {
      const store = await tx.ecommerceStoreConnection.findFirst({
        where: { id: storeId, tenantId: tenantUuid },
      });
      if (!store) {
        throw new Error(`EcommerceStoreConnection "${storeId}" not found for tenant "${tenantId}".`);
      }

      const lowerTopic = (topic || '').toLowerCase();
      const ownerUserId = await resolveDefaultTenantUserId(tx, tenantId);

      // Route A: Product / Inventory Sync
      if (
        lowerTopic.startsWith('products/') ||
        lowerTopic.startsWith('product.') ||
        lowerTopic.startsWith('inventory_levels/')
      ) {
        const normalizedProduct = adapter.normalizeProduct(payload);
        const productRes = await upsertProductInTx(tx, {
          tenantId,
          tenantUuid,
          store,
          product: normalizedProduct,
        });

        await tx.ecommerceSyncLog.create({
          data: {
            tenantId: tenantUuid,
            storeId: store.id,
            direction: 'INBOUND',
            topic,
            externalId: normalizedProduct.externalId || externalId || null,
            status: 'SUCCESS',
            latencyMs: Date.now() - startedAt,
          },
        });

        await tx.ecommerceStoreConnection.update({
          where: { id: store.id },
          data: { lastSyncedAt: new Date() },
        });

        return {
          status: 'SUCCESS' as const,
          entityType: 'PRODUCT' as const,
          productId: productRes.productId,
        };
      }

      // Route B: Customer Sync
      if (lowerTopic.startsWith('customers/') || lowerTopic.startsWith('customer.')) {
        const normalizedCustomer = adapter.normalizeCustomer(payload);
        const customerRes = await upsertCustomerInTx(tx, {
          tenantId,
          tenantUuid,
          store,
          customer: normalizedCustomer,
          ownerUserId,
          sourceIp: jobData.sourceIp,
        });

        await tx.ecommerceSyncLog.create({
          data: {
            tenantId: tenantUuid,
            storeId: store.id,
            direction: 'INBOUND',
            topic,
            externalId: normalizedCustomer.externalId || externalId || null,
            status: 'SUCCESS',
            latencyMs: Date.now() - startedAt,
          },
        });

        await tx.ecommerceStoreConnection.update({
          where: { id: store.id },
          data: { lastSyncedAt: new Date() },
        });

        return {
          status: 'SUCCESS' as const,
          entityType: 'CUSTOMER' as const,
          contactId: customerRes.contactId,
          accountId: customerRes.accountId,
        };
      }

      // Route C: Order Sync (orders/create, orders/paid, orders/updated, order.created, order.updated)
      const order: NormalizedOrder = adapter.normalizeOrder(payload);
      if (!order.externalId) {
        throw new Error('Normalized E-Commerce order is missing externalId.');
      }

      const existingOrderMap = await tx.ecommerceEntityMap.findUnique({
        where: {
          storeId_entityType_externalId: {
            storeId: store.id,
            entityType: 'ORDER',
            externalId: order.externalId,
          },
        },
      });

      const isReplay = Boolean(existingOrderMap);

      // Upsert Customer / Account (only increment order count / LTV on first ingestion of this order)
      let contactId: string | undefined;
      let accountId: string;

      if (order.customer?.email) {
        const customerRes = await upsertCustomerInTx(tx, {
          tenantId,
          tenantUuid,
          store,
          customer: order.customer,
          ownerUserId,
          orderAmountDelta: isReplay ? 0 : order.totalAmount,
          incrementOrderCount: !isReplay,
          sourceIp: jobData.sourceIp,
        });
        contactId = customerRes.contactId;
        accountId = customerRes.accountId;
      } else {
        let fallbackAccount = await tx.account.findFirst({
          where: { tenantId, accountName: `${store.storeName} Guest Orders` },
          select: { id: true },
        });
        if (!fallbackAccount) {
          const count = await tx.account.count({ where: { tenantId } });
          fallbackAccount = await tx.account.create({
            data: {
              tenantId,
              accountNumber: `ACC-EC-${String(count + 1).padStart(4, '0')}`,
              accountName: `${store.storeName} Guest Orders`,
              accountType: 'customer',
              assignedUserId: ownerUserId,
              createdById: ownerUserId,
            },
            select: { id: true },
          });
        }
        accountId = fallbackAccount.id;
      }

      const isPaid =
        order.financialStatus === 'paid' ||
        lowerTopic.includes('paid') ||
        order.status === 'completed';

      // Create or update CRM Deal idempotently
      let dealId: string;
      let existingTaxInvoiceId: string | undefined;

      if (existingOrderMap) {
        const existingDeal = await tx.deal.findFirst({
          where: { id: existingOrderMap.internalId, tenantId },
        });
        if (existingDeal) {
          const prevCustom = ((existingDeal.customFields as Record<string, any>) || {});
          existingTaxInvoiceId = prevCustom.ecommerceTaxInvoiceId as string | undefined;

          await tx.deal.update({
            where: { id: existingDeal.id },
            data: {
              amount: order.totalAmount,
              currency: order.currency,
              stage: isPaid ? 'WON' : existingDeal.stage,
              probability: isPaid ? 100 : existingDeal.probability,
              contactId: contactId || existingDeal.contactId,
              customFields: {
                ...prevCustom,
                ecommerceFinancialStatus: order.financialStatus,
                ecommerceFulfillmentStatus: order.fulfillmentStatus,
                ecommerceLastSyncedAt: new Date().toISOString(),
              } as Prisma.InputJsonValue,
            },
          });
          dealId = existingDeal.id;
        } else {
          // EntityMap pointed to a deleted deal; recreate
          const dealCount = await tx.deal.count({ where: { tenantId } });
          const createdDeal = await tx.deal.create({
            data: {
              tenantId,
              dealNumber: `DEAL-EC-${String(dealCount + 1).padStart(4, '0')}`,
              dealName: `${store.storeName} Order ${order.orderNumber}`,
              accountId,
              contactId,
              amount: order.totalAmount,
              currency: order.currency,
              closingDate: order.paidAt ? new Date(order.paidAt) : new Date(),
              stage: isPaid ? 'WON' : 'negotiation',
              probability: isPaid ? 100 : 50,
              dealType: 'new_business',
              leadSource: store.platform.toLowerCase(),
              description: order.note || `Synced from ${store.platform} (${order.orderNumber})`,
              assignedUserId: ownerUserId,
              createdById: ownerUserId,
              customFields: {
                ecommercePlatform: store.platform,
                ecommerceStoreId: store.id,
                ecommerceExternalOrderId: order.externalId,
                ecommerceOrderNumber: order.orderNumber,
                ecommerceFinancialStatus: order.financialStatus,
              } as Prisma.InputJsonValue,
            },
          });
          dealId = createdDeal.id;
        }
      } else {
        const dealCount = await tx.deal.count({ where: { tenantId } });
        const createdDeal = await tx.deal.create({
          data: {
            tenantId,
            dealNumber: `DEAL-EC-${String(dealCount + 1).padStart(4, '0')}`,
            dealName: `${store.storeName} Order ${order.orderNumber}`,
            accountId,
            contactId,
            amount: order.totalAmount,
            currency: order.currency,
            closingDate: order.paidAt ? new Date(order.paidAt) : new Date(),
            stage: isPaid ? 'WON' : 'negotiation',
            probability: isPaid ? 100 : 50,
            dealType: 'new_business',
            leadSource: store.platform.toLowerCase(),
            description: order.note || `Synced from ${store.platform} (${order.orderNumber})`,
            assignedUserId: ownerUserId,
            createdById: ownerUserId,
            customFields: {
              ecommercePlatform: store.platform,
              ecommerceStoreId: store.id,
              ecommerceExternalOrderId: order.externalId,
              ecommerceOrderNumber: order.orderNumber,
              ecommerceFinancialStatus: order.financialStatus,
            } as Prisma.InputJsonValue,
          },
        });
        dealId = createdDeal.id;
      }

      // Persist ORDER mapping idempotently
      await tx.ecommerceEntityMap.upsert({
        where: {
          storeId_entityType_externalId: {
            storeId: store.id,
            entityType: 'ORDER',
            externalId: order.externalId,
          },
        },
        create: {
          tenantId: tenantUuid,
          storeId: store.id,
          entityType: 'ORDER',
          externalId: order.externalId,
          internalId: dealId,
          lastExternalUpdatedAt: order.updatedAt ? new Date(order.updatedAt) : new Date(),
          syncHash: computeSyncHash({
            financialStatus: order.financialStatus,
            totalAmount: order.totalAmount,
            lineItems: order.lineItems.length,
          }),
        },
        update: {
          internalId: dealId,
          lastExternalUpdatedAt: order.updatedAt ? new Date(order.updatedAt) : new Date(),
          syncHash: computeSyncHash({
            financialStatus: order.financialStatus,
            totalAmount: order.totalAmount,
            lineItems: order.lineItems.length,
          }),
        },
      });

      // SARS 15% VAT TaxInvoice generation (idempotent: never duplicate for same order)
      let taxInvoiceId: string | undefined = existingTaxInvoiceId;
      if (store.autoCreateInvoices && isPaid && !taxInvoiceId) {
        const vatBreakdown = calculateSaVat(
          order.totalAmount,
          order.taxInclusive ? 'INCLUSIVE' : 'EXCLUSIVE',
          SA_STANDARD_VAT_RATE
        );
        const invoiceNumber = await generateNextTaxInvoiceNumber(tx, tenantId);
        const paidDate = order.paidAt ? new Date(order.paidAt) : new Date();

        const invoice = await tx.taxInvoice.create({
          data: {
            tenantId,
            invoiceNumber,
            accountId,
            status: 'PAID',
            currency: order.currency,
            subtotalExclVat: vatBreakdown.decimals.subtotalExclVat,
            vatAmount: vatBreakdown.decimals.vatAmount,
            totalInclVat: vatBreakdown.decimals.totalInclVat,
            amountPaid: vatBreakdown.decimals.totalInclVat,
            dueDate: paidDate,
          },
        });
        taxInvoiceId = invoice.id;

        // Link TaxInvoice back onto Deal customFields for replay idempotency
        const dealForUpdate = await tx.deal.findUnique({
          where: { id: dealId },
          select: { customFields: true },
        });
        const dealCustom = ((dealForUpdate?.customFields as Record<string, any>) || {});
        await tx.deal.update({
          where: { id: dealId },
          data: {
            customFields: {
              ...dealCustom,
              ecommerceTaxInvoiceId: taxInvoiceId,
              ecommerceInvoiceNumber: invoiceNumber,
            } as Prisma.InputJsonValue,
          },
        });

        accountingSyncPayload = {
          eventType: 'invoice.paid',
          tenantId,
          taxInvoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          merchantTransactionId: `EC-${store.platform.slice(0, 3)}-${order.externalId}`.slice(0, 32),
          amountPaid: vatBreakdown.totalInclVat,
          currency: invoice.currency,
          settledAt: paidDate.toISOString(),
        };
      }

      // Custom Fulfillment Hook: spawn PM 360 ProjectTask if template configured or service line items exist
      let fulfillmentTaskId: string | undefined;
      const needsServiceFulfillment =
        Boolean(store.fulfillmentProjectTemplateId) ||
        order.lineItems.some((item) => item.requiresServiceDelivery);

      if (needsServiceFulfillment) {
        const existingTask = await tx.task.findFirst({
          where: {
            tenantId,
            relatedEntityType: 'deal',
            relatedEntityId: dealId,
            category: 'Ecommerce Fulfillment',
          },
          select: { id: true },
        });

        if (existingTask) {
          fulfillmentTaskId = existingTask.id;
        } else {
          let targetProject = store.fulfillmentProjectTemplateId
            ? await tx.project.findFirst({
                where: { id: store.fulfillmentProjectTemplateId, tenantId },
                select: { id: true },
              })
            : null;

          if (!targetProject) {
            targetProject = await tx.project.findFirst({
              where: { tenantId },
              orderBy: { createdAt: 'desc' },
              select: { id: true },
            });
          }

          if (!targetProject) {
            targetProject = await tx.project.create({
              data: {
                tenantId,
                title: `${store.storeName} Fulfillment`,
                description: `Auto-provisioned PM 360 project for ${store.platform} order fulfillment.`,
                ownerId: ownerUserId,
                accountId,
                dealId,
                primaryContactId: contactId,
              },
              select: { id: true },
            });
          }

          const serviceLinesSummary = order.lineItems
            .map((li) => `- ${li.name} (SKU: ${li.sku || 'N/A'}) x${li.quantity}`)
            .join('\n');

          const task = await tx.task.create({
            data: {
              tenantId,
              projectId: targetProject.id,
              title: `Fulfill ${store.platform} Order ${order.orderNumber}`,
              description: `Automated E-Commerce fulfillment task for order ${order.orderNumber}.\n\nLine Items:\n${serviceLinesSummary}`,
              status: 'todo',
              priority: 'high',
              category: 'Ecommerce Fulfillment',
              assignedAgent: 'Worker',
              assigneeId: ownerUserId,
              creatorId: ownerUserId,
              relatedEntityType: 'deal',
              relatedEntityId: dealId,
              customFields: {
                ecommerceStoreId: store.id,
                ecommercePlatform: store.platform,
                ecommerceExternalOrderId: order.externalId,
                fulfillmentProjectTemplateId: store.fulfillmentProjectTemplateId || null,
              } as Prisma.InputJsonValue,
            },
          });
          fulfillmentTaskId = task.id;
        }
      }

      // Log successful inbound sync
      await tx.ecommerceSyncLog.create({
        data: {
          tenantId: tenantUuid,
          storeId: store.id,
          direction: 'INBOUND',
          topic,
          externalId: order.externalId,
          status: 'SUCCESS',
          latencyMs: Date.now() - startedAt,
        },
      });

      await tx.ecommerceStoreConnection.update({
        where: { id: store.id },
        data: { lastSyncedAt: new Date() },
      });

      socketBroadcastPayload = {
        storeId: store.id,
        storeName: store.storeName,
        platform: store.platform,
        externalOrderId: order.externalId,
        orderNumber: order.orderNumber,
        contactId,
        accountId,
        dealId,
        taxInvoiceId,
        fulfillmentTaskId,
        totalAmount: order.totalAmount,
        currency: order.currency,
        syncedAt: new Date().toISOString(),
      };

      return {
        status: 'SUCCESS' as const,
        entityType: 'ORDER' as const,
        contactId,
        accountId,
        dealId,
        taxInvoiceId,
        fulfillmentTaskId,
        idempotentReplay: isReplay,
      };
    });

    // Enqueue accounting sync outside transaction so BullMQ never holds DB locks
    if (accountingSyncPayload) {
      try {
        await enqueueAccounting(accountingSyncPayload);
      } catch (err: any) {
        console.warn(
          '[EcommerceSyncWorker] Could not enqueue accountingSyncQueue (Redis may be offline):',
          err.message
        );
      }
    }

    // Emit real-time Socket.io notification to tenant workspace
    if (socketBroadcastPayload) {
      emitSocket(tenantId, 'ecommerce:order_synced', socketBroadcastPayload);
    }

    return result;
  } catch (err: any) {
    try {
      await withTenantTx(tenantId, async (tx) => {
        await tx.ecommerceSyncLog.create({
          data: {
            tenantId: tenantUuid,
            storeId,
            direction: 'INBOUND',
            topic,
            externalId: externalId || null,
            status: 'FAILED',
            errorMessage: err.message || 'Unknown ecommerce sync error',
            latencyMs: Date.now() - startedAt,
          },
        });
      });
    } catch {
      // Avoid masking original error if failure logging fails
    }

    throw err;
  }
}

export interface EcommerceReconcileSweepReport {
  storesProcessed: number;
  customersSynced: number;
  ordersSynced: number;
  errors: Array<{ storeId: string; error: string }>;
}

/**
 * 15-minute incremental reconciliation sweep across active Shopify & WooCommerce stores.
 * Acts as a safety net for missed or delayed webhooks.
 */
export async function runEcommerceReconciliationSweep(
  specificStoreId?: string,
  options?: {
    adapterFactory?: (platform: string) => EcommercePlatformAdapter;
    redisClient?: RedisEchoStore;
  }
): Promise<EcommerceReconcileSweepReport> {
  const report: EcommerceReconcileSweepReport = {
    storesProcessed: 0,
    customersSynced: 0,
    ordersSynced: 0,
    errors: [],
  };

  const stores = specificStoreId
    ? await prisma.ecommerceStoreConnection.findMany({
        where: { id: specificStoreId, isActive: true },
      })
    : await prisma.ecommerceStoreConnection.findMany({
        where: { isActive: true },
      });

  for (const store of stores) {
    report.storesProcessed += 1;
    const sinceIso = (
      store.lastSyncedAt || new Date(Date.now() - 30 * 60 * 1000)
    ).toISOString();

    try {
      const adapter = options?.adapterFactory
        ? options.adapterFactory(store.platform)
        : createEcommerceAdapter(store.platform);

      const { orders, customers } = await adapter.fetchIncrementalUpdates(store, sinceIso);

      for (const customer of customers) {
        await processEcommerceInboundEvent(
          {
            tenantId: store.tenantId,
            storeId: store.id,
            platform: store.platform as EcommercePlatform,
            topic: store.platform === 'SHOPIFY' ? 'customers/update' : 'customer.updated',
            externalId: customer.externalId,
            payload: customer.raw || customer,
            receivedAt: new Date().toISOString(),
          },
          { adapter, redisClient: options?.redisClient }
        );
        report.customersSynced += 1;
      }

      for (const order of orders) {
        await processEcommerceInboundEvent(
          {
            tenantId: store.tenantId,
            storeId: store.id,
            platform: store.platform as EcommercePlatform,
            topic: store.platform === 'SHOPIFY' ? 'orders/updated' : 'order.updated',
            externalId: order.externalId,
            payload: order.raw || order,
            receivedAt: new Date().toISOString(),
          },
          { adapter, redisClient: options?.redisClient }
        );
        report.ordersSynced += 1;
      }
    } catch (err: any) {
      report.errors.push({
        storeId: store.id,
        error: err.message || 'Incremental reconciliation failed',
      });
    }
  }

  return report;
}

/**
 * Schedule the 15-minute BullMQ reconciliation cron job (`* /15 * * * *`).
 */
export async function scheduleEcommerceReconcileCron(): Promise<void> {
  try {
    const queue = getEcommerceReconcileQueue();
    await queue.upsertJobScheduler(
      'ecommerce-15m-reconcile',
      {
        pattern: '*/15 * * * *',
      },
      {
        name: 'ecommerce.reconcile_incremental',
        data: { triggeredBy: 'cron' },
      }
    );
  } catch (err: any) {
    console.warn(
      '[EcommerceReconcileWorker] Could not register 15-min cron scheduler (Redis may be offline):',
      err.message
    );
  }
}

export function createEcommerceSyncWorker(concurrency = 4): Worker {
  const worker = new Worker(
    QUEUE_NAMES.ECOMMERCE_INBOUND,
    async (job: Job<EcommerceInboundJobPayload>) => {
      console.log(
        `[EcommerceSyncWorker] Processing ${job.data.platform} ${job.data.topic} (store ${job.data.storeId}, ext ${job.data.externalId || 'n/a'})...`
      );
      return processEcommerceInboundEvent(job.data);
    },
    {
      connection: createRedisConnection(),
      concurrency,
    }
  );

  worker.on('completed', (job) => {
    console.log(`[EcommerceSyncWorker] Job ${job.id} (${job.name}) completed.`);
  });

  worker.on('failed', (job, err) => {
    console.error(`[EcommerceSyncWorker] Job ${job?.id} (${job?.name}) failed:`, err.message);
  });

  worker.on('error', (err) => {
    console.warn('[EcommerceSyncWorker Warning] Redis connection issue:', err.message);
  });

  return worker;
}

export function createEcommerceReconcileWorker(concurrency = 1): Worker {
  const worker = new Worker(
    QUEUE_NAMES.ECOMMERCE_RECONCILE,
    async (job: Job<{ storeId?: string }>) => {
      console.log(`[EcommerceReconcileWorker] Running 15-minute incremental reconciliation sweep (${job.id})...`);
      return runEcommerceReconciliationSweep(job.data?.storeId);
    },
    {
      connection: createRedisConnection(),
      concurrency,
    }
  );

  worker.on('completed', (job) => {
    console.log(`[EcommerceReconcileWorker] Job ${job.id} completed.`);
  });

  worker.on('failed', (job, err) => {
    console.error(`[EcommerceReconcileWorker] Job ${job?.id} failed:`, err.message);
  });

  worker.on('error', (err) => {
    console.warn('[EcommerceReconcileWorker Warning] Redis connection issue:', err.message);
  });

  void scheduleEcommerceReconcileCron();

  return worker;
}

export default createEcommerceSyncWorker;
