import type { Post } from '../api/posts';
import { db, type OutboxOpType } from '../db/dexie';
import { syncManager } from './syncManager';
import { makeOutboxOp } from './outboxHelpers';

export interface EnqueueParams {
  type: OutboxOpType;
  payload: Record<string, unknown>;
  localPost?: Post;
}

/** Adiciona op ao outbox e dispara sync imediato (se online). */
export async function enqueueOp(params: EnqueueParams): Promise<string> {
  const op = makeOutboxOp(params);
  await db.outbox.put(op);
  void syncManager.syncNow();
  return op.id;
}

/** Remove op (após rejeição ou decisão do utilizador). */
export async function removeOp(id: string): Promise<void> {
  await db.outbox.delete(id);
}

/** Forçar retry manual. */
export async function retryOp(id: string): Promise<void> {
  await db.outbox.update(id, {
    status: 'pending',
    attempts: 0,
    nextAttemptAt: Date.now(),
    lastError: undefined,
    updatedAt: Date.now(),
  });
  void syncManager.syncNow();
}