import { get, set, del } from 'idb-keyval';
import type {
  PersistedClient,
  Persister,
} from '@tanstack/react-query-persist-client';

export const OFFLINE_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours
export const OFFLINE_CACHE_KEY = 'shogun_projects_rq_cache_v1';
export const ACTIVE_TENANT_STORAGE_KEY = 'shogun_active_tenant_id';
export const OFFLINE_CACHE_BUSTER =
  (typeof import.meta !== 'undefined' &&
    (import.meta as any).env?.VITE_APP_BUILD_VERSION) ||
  'shogun-projects-0.2.0';

export interface IdbKeyvalLike {
  get: <T = unknown>(key: IDBValidKey) => Promise<T | undefined>;
  set: (key: IDBValidKey, value: unknown) => Promise<void>;
  del: (key: IDBValidKey) => Promise<void>;
}

function resolveTenantScopedCacheKey(baseKey: IDBValidKey): IDBValidKey {
  if (baseKey !== OFFLINE_CACHE_KEY || typeof window === 'undefined') {
    return baseKey;
  }
  try {
    const tenantId = window.localStorage.getItem(ACTIVE_TENANT_STORAGE_KEY);
    return tenantId ? `${OFFLINE_CACHE_KEY}:${tenantId}` : OFFLINE_CACHE_KEY;
  } catch {
    return baseKey;
  }
}

/**
 * Create a TanStack Query Persister backed by IndexedDB via `idb-keyval` (`get`, `set`, `del`).
 * Automatically namespaces the default cache key by active `tenantId` to prevent cross-tenant bleed.
 */
export function createIDBPersister(
  idbValidKey: IDBValidKey = OFFLINE_CACHE_KEY,
  store: IdbKeyvalLike = { get, set, del }
): Persister {
  return {
    persistClient: async (client: PersistedClient) => {
      try {
        await store.set(resolveTenantScopedCacheKey(idbValidKey), client);
      } catch (err) {
        console.warn('[OfflineSync] Failed to persist query cache to IndexedDB:', err);
      }
    },
    restoreClient: async () => {
      try {
        return await store.get<PersistedClient>(resolveTenantScopedCacheKey(idbValidKey));
      } catch (err) {
        console.warn('[OfflineSync] Failed to restore query cache from IndexedDB:', err);
        return undefined;
      }
    },
    removeClient: async () => {
      try {
        await store.del(resolveTenantScopedCacheKey(idbValidKey));
        if (idbValidKey === OFFLINE_CACHE_KEY) {
          await store.del(OFFLINE_CACHE_KEY);
        }
      } catch (err) {
        console.warn('[OfflineSync] Failed to clear query cache from IndexedDB:', err);
      }
    },
  };
}

export function createDefaultPersistOptions() {
  return {
    persister: createIDBPersister(),
    maxAge: OFFLINE_CACHE_MAX_AGE_MS,
    buster: OFFLINE_CACHE_BUSTER,
  };
}

/**
 * Purge tenant IndexedDB query cache, offline mutation queue, and localStorage workspace caches on logout/401.
 */
export async function purgeTenantBrowserCaches(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const activeTenant = window.localStorage.getItem(ACTIVE_TENANT_STORAGE_KEY);
    if (activeTenant) {
      await del(`${OFFLINE_CACHE_KEY}:${activeTenant}`).catch(() => {});
    }
    await del(OFFLINE_CACHE_KEY).catch(() => {});
    await del('shogun_offline_mutation_queue_v1').catch(() => {});

    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (
        k &&
        (k === ACTIVE_TENANT_STORAGE_KEY ||
          k.startsWith('shogun_pm_') ||
          k.startsWith('shogun_quotes_') ||
          k.startsWith('shogun_tax_invoices_'))
      ) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore private-browsing storage cleanup errors
  }
}
