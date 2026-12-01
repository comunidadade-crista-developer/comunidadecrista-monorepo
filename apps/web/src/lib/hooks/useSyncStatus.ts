import { useOnline } from './useOnline';

export type SyncStatus = 'online' | 'syncing' | 'offline' | 'sync_error';

export function useSyncStatus(): {
  status: SyncStatus;
  outboxCount: number;
  retry: () => void;
} {
  // Stub em E7. Implementação real em E10 (outbox Dexie + healthcheck).
  const online = useOnline();
  return {
    status: online ? 'online' : 'offline',
    outboxCount: 0,
    retry: () => {},
  };
}