import { get, set, del } from 'idb-keyval';
import type { QueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import type { IdbKeyvalLike } from './idbPersister';

export const OFFLINE_MUTATION_QUEUE_KEY = 'shogun_offline_mutation_queue_v1';

export type OfflineMutationKind =
  | 'task_patch'
  | 'timelog_create'
  | 'site_report_create';

export interface OfflineMutationHeaders {
  'Idempotency-Key': string;
  'X-Client-Timestamp': string;
  [key: string]: string;
}

export interface QueuedOfflineMutation {
  id: string;
  kind: OfflineMutationKind;
  method: 'POST' | 'PATCH';
  url: string;
  payload: Record<string, unknown>;
  idempotencyKey: string;
  clientTimestamp: string;
  createdAt: string;
}

export interface OfflineTaskPatchVariables {
  taskId: string;
  data: Record<string, unknown>;
  idempotencyKey?: string;
  clientTimestamp?: string;
}

export interface OfflineTimeLogVariables {
  taskId: string;
  projectId?: string;
  hoursLogged: number;
  date?: string;
  description?: string;
  isBillable?: boolean;
  hourlyRate?: number;
  idempotencyKey?: string;
  clientTimestamp?: string;
}

export interface OfflineSiteReportVariables {
  projectId: string;
  data: Record<string, unknown>;
  idempotencyKey?: string;
  clientTimestamp?: string;
}

export const OFFLINE_MUTATION_KEYS = {
  patchTask: ['offline', 'tasks', 'patch'] as const,
  createTimeLog: ['offline', 'timelogs', 'create'] as const,
  createSiteReport: ['offline', 'site-reports', 'create'] as const,
};

export type OfflineMutationExecutor = (
  mutation: QueuedOfflineMutation,
  headers: OfflineMutationHeaders
) => Promise<unknown>;

const defaultStore: IdbKeyvalLike = { get, set, del };

const defaultExecutor: OfflineMutationExecutor = async (mutation, headers) => {
  const res = await api.request({
    method: mutation.method,
    url: mutation.url,
    data: mutation.payload,
    headers,
  });
  return res.data;
};

/**
 * Generate a deterministic UUIDv4 idempotency key at mutation creation time.
 */
export function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// ==========================================
// Reactive Queue Subscribers
// ==========================================

export interface OfflineQueueEvent {
  queuedCount: number;
  isFlushing: boolean;
  justSyncedCount: number;
}

type QueueListener = (event: OfflineQueueEvent) => void;
const listeners = new Set<QueueListener>();
let flushingState = false;

function emitQueueEvent(queuedCount: number, isFlushing: boolean, justSyncedCount = 0): void {
  const payload: OfflineQueueEvent = { queuedCount, isFlushing, justSyncedCount };
  listeners.forEach((listener) => {
    try {
      listener(payload);
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function subscribeOfflineQueue(listener: QueueListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// ==========================================
// IndexedDB FIFO Queue Operations
// ==========================================

export async function getQueuedMutations(
  store: IdbKeyvalLike = defaultStore
): Promise<QueuedOfflineMutation[]> {
  try {
    const items = await store.get<QueuedOfflineMutation[]>(OFFLINE_MUTATION_QUEUE_KEY);
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

export async function enqueueOfflineMutation(
  input: {
    kind: OfflineMutationKind;
    method: 'POST' | 'PATCH';
    url: string;
    payload: Record<string, unknown>;
    idempotencyKey?: string;
    clientTimestamp?: string;
  },
  store: IdbKeyvalLike = defaultStore
): Promise<QueuedOfflineMutation> {
  const nowIso = input.clientTimestamp || new Date().toISOString();
  const idempotencyKey = input.idempotencyKey || generateIdempotencyKey();

  const entry: QueuedOfflineMutation = {
    id: idempotencyKey,
    kind: input.kind,
    method: input.method,
    url: input.url,
    payload: input.payload,
    idempotencyKey,
    clientTimestamp: nowIso,
    createdAt: nowIso,
  };

  const existing = await getQueuedMutations(store);
  const nextQueue = [...existing, entry];
  await store.set(OFFLINE_MUTATION_QUEUE_KEY, nextQueue);
  emitQueueEvent(nextQueue.length, flushingState, 0);

  return entry;
}

export async function clearOfflineQueue(
  store: IdbKeyvalLike = defaultStore
): Promise<void> {
  await store.del(OFFLINE_MUTATION_QUEUE_KEY);
  emitQueueEvent(0, false, 0);
}

export interface FlushQueueResult {
  flushedCount: number;
  failedCount: number;
  remainingCount: number;
  flushedKeys: string[];
}

/**
 * Drain the IndexedDB offline mutation queue in strict FIFO order.
 * Stops immediately on network failure so un-synced mutations retain their exact order.
 */
export async function flushOfflineQueue(
  executor: OfflineMutationExecutor = defaultExecutor,
  store: IdbKeyvalLike = defaultStore
): Promise<FlushQueueResult> {
  if (flushingState) {
    const current = await getQueuedMutations(store);
    return {
      flushedCount: 0,
      failedCount: 0,
      remainingCount: current.length,
      flushedKeys: [],
    };
  }

  const queue = await getQueuedMutations(store);
  if (queue.length === 0) {
    return { flushedCount: 0, failedCount: 0, remainingCount: 0, flushedKeys: [] };
  }

  flushingState = true;
  emitQueueEvent(queue.length, true, 0);

  const remaining: QueuedOfflineMutation[] = [...queue];
  const flushedKeys: string[] = [];
  let failedCount = 0;

  try {
    while (remaining.length > 0) {
      const next = remaining[0];
      const headers: OfflineMutationHeaders = {
        'Idempotency-Key': next.idempotencyKey,
        'X-Client-Timestamp': next.clientTimestamp,
      };

      try {
        await executor(next, headers);
        remaining.shift();
        flushedKeys.push(next.idempotencyKey);
        await store.set(OFFLINE_MUTATION_QUEUE_KEY, remaining);
      } catch (err: any) {
        failedCount += 1;
        const status = err?.response?.status;
        // Evict permanent non-retryable 4xx poison-pill mutations so they never block FIFO queue forever
        if (typeof status === 'number' && status >= 400 && status < 500 && status !== 408 && status !== 429) {
          console.warn(
            `[OfflineSync] Dropping non-retryable ${status} mutation (${next.kind} ${next.idempotencyKey}) from offline queue.`
          );
          remaining.shift();
          await store.set(OFFLINE_MUTATION_QUEUE_KEY, remaining);
          continue;
        }
        // Stop draining on transient network/5xx/429 errors to guarantee strict FIFO ordering
        break;
      }
    }

    if (remaining.length === 0) {
      await store.del(OFFLINE_MUTATION_QUEUE_KEY);
    }
  } finally {
    flushingState = false;
    emitQueueEvent(remaining.length, false, remaining.length === 0 ? flushedKeys.length : 0);
  }

  return {
    flushedCount: flushedKeys.length,
    failedCount,
    remainingCount: remaining.length,
    flushedKeys,
  };
}

/**
 * Attach `window` `'online'` listener so queued FIFO mutations automatically flush
 * and paused TanStack Query mutations resume as soon as connectivity returns.
 */
export function bindOnlineAutoFlush(
  queryClient?: QueryClient,
  executor: OfflineMutationExecutor = defaultExecutor,
  store: IdbKeyvalLike = defaultStore
): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const onOnline = async () => {
    await flushOfflineQueue(executor, store);
    if (queryClient) {
      await queryClient.resumePausedMutations();
    }
  };

  window.addEventListener('online', onOnline);
  return () => {
    window.removeEventListener('online', onOnline);
  };
}

// ==========================================
// TanStack Query Offline-First Mutation Defaults
// ==========================================

/**
 * Configure TanStack Query `networkMode: 'offlineFirst'` mutation defaults for
 * high-frequency South African field operations:
 * - PATCH /api/v1/tasks/:id (Kanban & status moves)
 * - POST  /api/v1/timelogs (timesheet entries)
 * - POST  /api/v1/projects/:id/site-reports (AEC site notes)
 */
export function registerOfflineMutationDefaults(queryClient: QueryClient): void {
  queryClient.setMutationDefaults(OFFLINE_MUTATION_KEYS.patchTask, {
    networkMode: 'offlineFirst',
    retry: 3,
    mutationFn: async (vars: OfflineTaskPatchVariables) => {
      const headers: OfflineMutationHeaders = {
        'Idempotency-Key': vars.idempotencyKey || generateIdempotencyKey(),
        'X-Client-Timestamp': vars.clientTimestamp || new Date().toISOString(),
      };
      const res = await api.patch(`/v1/tasks/${vars.taskId}`, vars.data, { headers });
      return res.data;
    },
  });

  queryClient.setMutationDefaults(OFFLINE_MUTATION_KEYS.createTimeLog, {
    networkMode: 'offlineFirst',
    retry: 3,
    mutationFn: async (vars: OfflineTimeLogVariables) => {
      const { idempotencyKey, clientTimestamp, ...payload } = vars;
      const headers: OfflineMutationHeaders = {
        'Idempotency-Key': idempotencyKey || generateIdempotencyKey(),
        'X-Client-Timestamp': clientTimestamp || new Date().toISOString(),
      };
      const res = await api.post('/v1/timelogs', payload, { headers });
      return res.data;
    },
  });

  queryClient.setMutationDefaults(OFFLINE_MUTATION_KEYS.createSiteReport, {
    networkMode: 'offlineFirst',
    retry: 3,
    mutationFn: async (vars: OfflineSiteReportVariables) => {
      const headers: OfflineMutationHeaders = {
        'Idempotency-Key': vars.idempotencyKey || generateIdempotencyKey(),
        'X-Client-Timestamp': vars.clientTimestamp || new Date().toISOString(),
      };
      const res = await api.post(
        `/v1/projects/${vars.projectId}/site-reports`,
        vars.data,
        { headers }
      );
      return res.data;
    },
  });
}
