import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { ApiError } from "@/lib/api/client";
import { useAuthStore } from "@/lib/stores/authStore";
import { reportsOwnerKey } from "@/lib/hooks/queries/useOwnReports";
import { postsOwnerKey } from "@/lib/hooks/queries/postsKeys";
import { syncManager } from "@/lib/sync/syncManager";
import { subscribeSyncInvalidation } from "@/lib/sync/syncInvalidation";
import { StudyParticipationSync } from "@/components/StudyParticipationSync";
import { SyncNotifications } from "@/components/SyncNotifications";
import { ToastProvider } from "@/components/Toast";
import { TooltipProvider } from "@/components/Tooltip";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: (count, err) => {
              if (
                err instanceof ApiError &&
                (err.status === 401 || err.code === "account_changed")
              )
                return false;
              return count < 1;
            },
          },
        },
      }),
  );

  useEffect(() => {
    const unsubscribe = subscribeSyncInvalidation(client);
    const unsubscribeAuth = useAuthStore.subscribe((state, previous) => {
      const previousOwnerId = previous.user?.id;
      if (previousOwnerId && previousOwnerId !== state.user?.id) {
        if (state.status === "unauthenticated") syncManager.stop();
        const queryKey = postsOwnerKey(previousOwnerId);
        void client.cancelQueries({ queryKey });
        // Limpar apenas memória; o cache Dexie de A permanece para a próxima sessão.
        client.removeQueries({ queryKey });
        void client.cancelQueries({
          queryKey: reportsOwnerKey(previousOwnerId),
        });
        client.removeQueries({ queryKey: reportsOwnerKey(previousOwnerId) });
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
        <ToastProvider>
          <SyncNotifications />
          <StudyParticipationSync />
          {children}
        </ToastProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
