import { useLiveQuery } from 'dexie-react-hooks';
import { db, type OutboxOp } from '../db/dexie';

export interface UseOutboxResult {
  ops: OutboxOp[];
  isLoading: boolean;
}

export function useOutbox(): UseOutboxResult {
  const ops = useLiveQuery(
    async () => db.outbox.orderBy('createdAt').reverse().toArray(),
    [],
  );
  return {
    ops: ops ?? [],
    isLoading: ops === undefined,
  };
}

export function useOutboxCounts(): { pending: number; failed: number } {
  const result = useLiveQuery(async () => {
    const all = await db.outbox.toArray();
    return {
      pending: all.filter((o) => o.status === 'pending' || o.status === 'syncing').length,
      failed: all.filter((o) => o.status === 'failed').length,
    };
  }, []);
  return result ?? { pending: 0, failed: 0 };
}