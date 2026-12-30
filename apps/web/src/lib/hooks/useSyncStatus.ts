import { useEffect } from "react";
import { useSyncStore, type SyncStatusValue } from "../stores/syncStore";
import { useOnline } from "./useOnline";

export type SyncStatus = "online" | "syncing" | "offline" | "sync_error";

export interface SyncStatusResult {
  status: SyncStatus;
  pendingCount: number;
  failedCount: number;
  lastError: string | null;
  retry: () => void;
}

export function useSyncStatus(): SyncStatusResult {
  const isOnline = useOnline();
  const storeStatus = useSyncStore((s) => s.status);
  const pendingCount = useSyncStore((s) => s.pendingCount);
  const failedCount = useSyncStore((s) => s.failedCount);
  const lastError = useSyncStore((s) => s.lastError);
  const setOnline = useSyncStore((s) => s.setOnline);

  useEffect(() => {
    setOnline(isOnline);
  }, [isOnline, setOnline]);

  let status: SyncStatus;
  if (!isOnline) status = "offline";
  else if (storeStatus === "syncing") status = "syncing";
  else if (failedCount > 0 || storeStatus === "error") status = "sync_error";
  else status = "online";

  return {
    status,
    pendingCount,
    failedCount,
    lastError,
    retry: () => {
      // Import dinâmico para evitar ciclo (syncManager importa store)
      void import("../sync/syncManager").then(({ syncManager }) => {
        void syncManager.syncNow();
      });
    },
  };
}

// Export para uso em testes manuais
export type { SyncStatusValue };
