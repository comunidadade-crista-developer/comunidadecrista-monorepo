import { useLiveQuery } from 'dexie-react-hooks';
import type { Post } from '../api/posts';
import { db, type OutboxStatus } from '../db/dexie';

export interface PendingPost {
  opId: string;
  post: Post;
  status: OutboxStatus;
  error?: { code: string; message?: string };
  attempts: number;
}

const VISIBLE_STATUSES: OutboxStatus[] = ['pending', 'syncing', 'failed', 'rejected'];

export function usePendingPosts(): PendingPost[] {
  const result = useLiveQuery(async () => {
    const all = await db.outbox.toArray();
    return all
      .filter((op) => op.type === 'post.create' && op.localPost)
      .filter((op) => VISIBLE_STATUSES.includes(op.status))
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((op) => ({
        opId: op.id,
        post: op.localPost!,
        status: op.status,
        error: op.lastError,
        attempts: op.attempts,
      }));
  }, []);

  return result ?? [];
}