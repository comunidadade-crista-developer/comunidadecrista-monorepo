import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { ApiError } from '@/lib/api/client';
import { useAuthStore } from '@/lib/stores/authStore';
import { authCache } from '@/lib/auth/authCache';
import { getActiveOwnerId } from '@/lib/auth/sessionOwner';
import { postsOwnerKey } from '@/lib/hooks/queries/postsKeys';
import { syncManager } from '@/lib/sync/syncManager';
import { subscribeSyncInvalidation } from '@/lib/sync/syncInvalidation';
import { StudyParticipationSync } from '@/components/StudyParticipationSync';
import { SyncNotifications } from '@/components/SyncNotifications';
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
        queryCache: new QueryCache({
          onError: (err, query) => {
            // Uma resposta atrasada de A não pode terminar a sessão de B.
            if (query.queryKey[0] === 'posts' && query.queryKey[1] !== getActiveOwnerId()) return;
            handleSessionExpired(err);
          },
        }),
        mutationCache: new MutationCache({ onError: handleSessionExpired }),
      }),
  );

  useEffect(() => {
    const unsubscribe = subscribeSyncInvalidation(client);
    const unsubscribeAuth = useAuthStore.subscribe((state, previous) => {
      const previousOwnerId = previous.user?.id;
      if (previousOwnerId && previousOwnerId !== state.user?.id) {
        const queryKey = postsOwnerKey(previousOwnerId);
        void client.cancelQueries({ queryKey });
        // Limpar apenas memória; o cache Dexie de A permanece para a próxima sessão.
        client.removeQueries({ queryKey });
      }
    });
    return () => {
      unsubscribeAuth();
      unsubscribe();
    };
  }, [client]);
  
  return (
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <ToastProvider><SyncNotifications /><StudyParticipationSync />{children}</ToastProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}