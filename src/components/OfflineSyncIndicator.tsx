import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { WifiOff, RefreshCw, CheckCircle2 } from 'lucide-react';
import {
  getQueuedMutations,
  subscribeOfflineQueue,
  bindOnlineAutoFlush,
} from '../lib/offlineSync/offlineMutationQueue';

export const OfflineSyncIndicator: React.FC = () => {
  const queryClient = useQueryClient();
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [queuedCount, setQueuedCount] = useState<number>(0);
  const [isFlushing, setIsFlushing] = useState<boolean>(false);
  const [showSyncedToast, setShowSyncedToast] = useState<boolean>(false);

  useEffect(() => {
    let toastTimer: ReturnType<typeof setTimeout> | null = null;

    const refreshCounts = async () => {
      const idbItems = await getQueuedMutations();
      const pausedCount = queryClient
        .getMutationCache()
        .getAll()
        .filter((m) => m.state.isPaused).length;
      setQueuedCount(idbItems.length + pausedCount);
    };

    void refreshCounts();

    const unsubQueue = subscribeOfflineQueue((evt) => {
      const pausedCount = queryClient
        .getMutationCache()
        .getAll()
        .filter((m) => m.state.isPaused).length;
      const total = evt.queuedCount + pausedCount;
      setQueuedCount(total);
      setIsFlushing(evt.isFlushing);

      if (evt.justSyncedCount > 0 && total === 0) {
        setShowSyncedToast(true);
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => setShowSyncedToast(false), 4500);
      }
    });

    const unsubCache = queryClient.getMutationCache().subscribe(() => {
      void refreshCounts();
    });

    const unsubAutoFlush = bindOnlineAutoFlush(queryClient);

    const handleOffline = () => {
      setIsOnline(false);
      setShowSyncedToast(false);
    };

    const handleOnline = () => {
      setIsOnline(true);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      unsubQueue();
      unsubCache();
      unsubAutoFlush();
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (toastTimer) clearTimeout(toastTimer);
    };
  }, [queryClient]);

  if (!isOnline) {
    const label =
      queuedCount === 1
        ? 'Offline – 1 change queued'
        : queuedCount > 1
        ? `Offline – ${queuedCount} changes queued`
        : 'Offline – Local queue active';

    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-semibold"
      >
        <WifiOff className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </div>
    );
  }

  if (isFlushing || queuedCount > 0) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs font-semibold"
      >
        <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
        <span>
          Syncing {queuedCount} offline {queuedCount === 1 ? 'change' : 'changes'}...
        </span>
      </div>
    );
  }

  if (showSyncedToast) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-semibold shadow-lg"
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>All offline changes synced</span>
      </div>
    );
  }

  return null;
};

export default OfflineSyncIndicator;
