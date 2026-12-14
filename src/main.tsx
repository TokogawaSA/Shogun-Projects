import React, { useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { TOKEN_STORAGE_KEY } from './services/api';
import {
  createDefaultPersistOptions,
  OFFLINE_CACHE_MAX_AGE_MS,
} from './lib/offlineSync/idbPersister';
import {
  registerOfflineMutationDefaults,
  flushOfflineQueue,
  bindOnlineAutoFlush,
} from './lib/offlineSync/offlineMutationQueue';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2,
      gcTime: OFFLINE_CACHE_MAX_AGE_MS,
      refetchOnWindowFocus: false,
      retry: 1,
      networkMode: 'offlineFirst',
    },
    mutations: {
      networkMode: 'offlineFirst',
      retry: 3,
    },
  },
});

registerOfflineMutationDefaults(queryClient);

const persistOptions = createDefaultPersistOptions();

const CacheLifecycleBridge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    const unbindOnline = bindOnlineAutoFlush(queryClient);
    const clearInMemoryQueryCache = () => {
      queryClient.clear();
    };
    window.addEventListener('shogun:unauthorized', clearInMemoryQueryCache);
    window.addEventListener('shogun:logout', clearInMemoryQueryCache);
    return () => {
      unbindOnline();
      window.removeEventListener('shogun:unauthorized', clearInMemoryQueryCache);
      window.removeEventListener('shogun:logout', clearInMemoryQueryCache);
    };
  }, []);

  return <>{children}</>;
};

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={persistOptions}
      onSuccess={() => {
        // Only replay queued staff mutations if an authenticated staff JWT exists and not on external public/portal routes
        const hasStaffToken = Boolean(localStorage.getItem(TOKEN_STORAGE_KEY));
        const path = window.location.pathname;
        const isExternalSurface =
          path === '/portal' ||
          path.startsWith('/portal/') ||
          path.startsWith('/book/') ||
          path.startsWith('/forms/') ||
          path.startsWith('/public/forms/');
        if (!hasStaffToken || isExternalSurface) return;

        void flushOfflineQueue().then(() => {
          if (typeof navigator === 'undefined' || navigator.onLine) {
            return queryClient.resumePausedMutations();
          }
          return undefined;
        });
      }}
    >
      <CacheLifecycleBridge>
        <AuthProvider>
          <App />
        </AuthProvider>
      </CacheLifecycleBridge>
    </PersistQueryClientProvider>
  </React.StrictMode>
);
