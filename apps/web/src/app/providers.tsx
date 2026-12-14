import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { ApiError } from '@/lib/api/client';
import { useAuthStore } from '@/lib/stores/authStore';
import { authCache } from '@/lib/auth/authCache';
import { syncManager } from '@/lib/sync/syncManager'
import { subscribeSyncInvalidation } from '@/lib/sync/syncInvalidation';
import { ToastProvider } from '@/components/Toast';
import { TooltipProvider } from '@/components/Tooltip';

function handleSessionExpired(err: unknown) {
  if (err instanceof ApiError && err.code === 'session_expired') {
    syncManager.stop();
    authCache.clear();
    useAuthStore.getState().clear();
  }
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: (count, err) => {
              if (err instanceof ApiError && err.status === 401) return false;
              return count < 1;
            },
          },
        },
        queryCache: new QueryCache({ onError: handleSessionExpired }),
        mutationCache: new MutationCache({ onError: handleSessionExpired }),
      }),
  );

  useEffect(() => {
    const unsubscribe = subscribeSyncInvalidation(client);
    return () => {
      unsubscribe();
    };
  }, [client]);
  
  return (
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <ToastProvider>{children}</ToastProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}