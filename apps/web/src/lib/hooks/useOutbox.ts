import type { OutboxOp } from "../db/dexie";
import { useOwnedOutbox } from "./useOwnedOutbox";

export interface UseOutboxResult {
  ops: OutboxOp[];
  isLoading: boolean;
}

export function useOutbox(): UseOutboxResult {
  const { ops, isLoading } = useOwnedOutbox();
  return { ops: [...ops].sort((a, b) => b.createdAt - a.createdAt), isLoading };
}

export function useOutboxCounts(): { pending: number; failed: number } {
  const { ops } = useOwnedOutbox();
  return {
    pending: ops.filter((o) => o.status === "pending" || o.status === "syncing")
      .length,
    failed: ops.filter((o) => o.status === "failed").length,
  };
}
