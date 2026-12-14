import { describe, it, expect, beforeEach } from 'vitest';
import type { PersistedClient } from '@tanstack/react-query-persist-client';
import {
  createIDBPersister,
  OFFLINE_CACHE_MAX_AGE_MS,
  OFFLINE_CACHE_BUSTER,
  type IdbKeyvalLike,
} from '../lib/offlineSync/idbPersister';
import {
  enqueueOfflineMutation,
  flushOfflineQueue,
  getQueuedMutations,
  clearOfflineQueue,
  bindOnlineAutoFlush,
  type OfflineMutationHeaders,
  type QueuedOfflineMutation,
} from '../lib/offlineSync/offlineMutationQueue';

function createMemoryIdbStore(): IdbKeyvalLike & { backingMap: Map<IDBValidKey, unknown> } {
  const backingMap = new Map<IDBValidKey, unknown>();
  return {
    backingMap,
    get: async <T = unknown>(key: IDBValidKey) => backingMap.get(key) as T | undefined,
    set: async (key: IDBValidKey, value: unknown) => {
      backingMap.set(key, structuredClone(value));
    },
    del: async (key: IDBValidKey) => {
      backingMap.delete(key);
    },
  };
}

describe('Phase 2 – IndexedDB Persistence & FIFO Offline Mutation Queue', () => {
  let memoryStore: ReturnType<typeof createMemoryIdbStore>;

  beforeEach(async () => {
    memoryStore = createMemoryIdbStore();
    await clearOfflineQueue(memoryStore);
  });

  it('persists, restores, and removes TanStack Query cache via idb-keyval with 24h maxAge and version buster', async () => {
    expect(OFFLINE_CACHE_MAX_AGE_MS).toBe(24 * 60 * 60 * 1000);
    expect(OFFLINE_CACHE_BUSTER).toBeTruthy();

    const persister = createIDBPersister('test_rq_cache', memoryStore);
    const snapshot: PersistedClient = {
      timestamp: Date.now(),
      buster: OFFLINE_CACHE_BUSTER,
      clientState: {
        mutations: [],
        queries: [],
      },
    };

    await persister.persistClient(snapshot);
    const restored = await persister.restoreClient();
    expect(restored).toEqual(snapshot);

    await persister.removeClient();
    const afterRemove = await persister.restoreClient();
    expect(afterRemove).toBeUndefined();
  });

  it('persists offline mutations to idb-keyval with UUIDv4 Idempotency-Key & X-Client-Timestamp and flushes in strict FIFO order when online triggers', async () => {
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    // 1. Enqueue 3 field mutations while offline
    const m1 = await enqueueOfflineMutation(
      {
        kind: 'task_patch',
        method: 'PATCH',
        url: '/v1/tasks/task-101',
        payload: { status: 'review' },
      },
      memoryStore
    );

    const m2 = await enqueueOfflineMutation(
      {
        kind: 'timelog_create',
        method: 'POST',
        url: '/v1/timelogs',
        payload: { taskId: 'task-101', hoursLogged: 2.5, description: 'Site walk' },
      },
      memoryStore
    );

    const m3 = await enqueueOfflineMutation(
      {
        kind: 'site_report_create',
        method: 'POST',
        url: '/v1/projects/proj-99/site-reports',
        payload: { weather: 'Clear', observations: 'Concrete pour inspected' },
      },
      memoryStore
    );

    // 2. Assert all 3 mutations are persisted in IndexedDB store with deterministic UUIDv4 keys
    const persisted = await getQueuedMutations(memoryStore);
    expect(persisted).toHaveLength(3);
    for (const item of persisted) {
      expect(item.idempotencyKey).toMatch(uuidRegex);
      expect(Number.isNaN(Date.parse(item.clientTimestamp))).toBe(false);
    }

    // 3. Simulate window 'online' trigger via bindOnlineAutoFlush (or direct flushOfflineQueue in Node env)
    const delivered: Array<{
      mutation: QueuedOfflineMutation;
      headers: OfflineMutationHeaders;
    }> = [];

    const mockExecutor = async (
      mutation: QueuedOfflineMutation,
      headers: OfflineMutationHeaders
    ) => {
      delivered.push({ mutation, headers });
      return { ok: true };
    };

    if (typeof window !== 'undefined') {
      const unbind = bindOnlineAutoFlush(undefined, mockExecutor, memoryStore);
      window.dispatchEvent(new Event('online'));
      await new Promise((r) => setTimeout(r, 30));
      unbind();
    } else {
      // Node test environment: invoke flushOfflineQueue directly
      const result = await flushOfflineQueue(mockExecutor, memoryStore);
      expect(result.flushedCount).toBe(3);
      expect(result.remainingCount).toBe(0);
    }

    // 4. Verify strict FIFO delivery order and exact Idempotency-Key + X-Client-Timestamp headers
    expect(delivered).toHaveLength(3);
    expect(delivered.map((d) => d.mutation.kind)).toEqual([
      'task_patch',
      'timelog_create',
      'site_report_create',
    ]);
    expect(delivered.map((d) => d.headers['Idempotency-Key'])).toEqual([
      m1.idempotencyKey,
      m2.idempotencyKey,
      m3.idempotencyKey,
    ]);
    expect(delivered.map((d) => d.headers['X-Client-Timestamp'])).toEqual([
      m1.clientTimestamp,
      m2.clientTimestamp,
      m3.clientTimestamp,
    ]);

    // 5. Verify IndexedDB queue is completely drained
    const remaining = await getQueuedMutations(memoryStore);
    expect(remaining).toHaveLength(0);
  });
});
