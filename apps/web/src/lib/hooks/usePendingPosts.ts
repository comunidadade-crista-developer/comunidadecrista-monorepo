import type { Post } from "../api/posts";
import type { OutboxStatus } from "../db/dexie";
import { useOwnedOutbox } from "./useOwnedOutbox";

export interface PendingPost {
  opId: string;
  creationKey: string;
  post: Post;
  status: OutboxStatus;
  error?: { code: string; message?: string };
  attempts: number;
}

const VISIBLE_STATUSES: OutboxStatus[] = [
  "pending",
  "syncing",
  "failed",
  "rejected",
];

export function usePendingPosts(): PendingPost[] {
  const { ops } = useOwnedOutbox();
  return ops
    .filter((op) => op.type === "post.create" && op.localPost)
    .filter((op) => VISIBLE_STATUSES.includes(op.status))
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((op) => ({
      opId: op.id,
      creationKey: op.idempotencyKey,
      post: op.localPost!,
      status: op.status,
      error: op.lastError,
      attempts: op.attempts,
    }));
}
