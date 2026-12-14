import type { SyncOperation } from '@comunidade/shared';
import { ApiError } from '../api/client';
import { postSync } from '../api/sync';
import { db, type OutboxOp } from '../db/dexie';
import { useSyncStore } from '../stores/syncStore';
import {
  BATCH_SIZE,
  MAX_ATTEMPTS,
  computeBackoff,
  isEligible,
} from './outboxHelpers';

const PERIODIC_INTERVAL_MS = 30_000;
const BETWEEN_BATCHES_MS = 1_000;
const DEFERRED_DELAY_MS = 2_000;
const RATE_LIMIT_DELAY_MS = 60_000;

type Listener = (event: SyncEvent) => void;

export type SyncEvent =
  | { type: 'sync.started' }
  | { type: 'sync.finished'; applied: string[] }
  | { type: 'sync.failed'; error: string }
  | { type: 'op.applied'; op: OutboxOp; result: unknown }
  | { type: 'op.rejected'; op: OutboxOp; error: { code: string; message?: string } }
  | { type: 'op.failed'; op: OutboxOp; error: { code: string; message?: string } };

class SyncManager {
  private started = false;
  private isSyncing = false;
  private syncRequested = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<Listener>();
  private onlineHandler: (() => void) | null = null;
  private offlineHandler: (() => void) | null = null;
  private focusHandler: (() => void) | null = null;

  start(): void {
    if (this.started) return;
    this.started = true;

    if (typeof window !== 'undefined') {
      this.onlineHandler = () => {
        useSyncStore.getState().setOnline(true);
        void this.syncNow();
      };
      this.offlineHandler = () => {
        useSyncStore.getState().setOnline(false);
      };
      this.focusHandler = () => {
        if (document.visibilityState === 'visible') {
          void this.syncNow();
        }
      };
      window.addEventListener('online', this.onlineHandler);
      window.addEventListener('offline', this.offlineHandler);
      document.addEventListener('visibilitychange', this.focusHandler);
    }

    void this.refreshCounts();
    void this.syncNow();
  }

  stop(): void {
    this.started = false;
    this.syncRequested = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (typeof window !== 'undefined') {
      if (this.onlineHandler) window.removeEventListener('online', this.onlineHandler);
      if (this.offlineHandler) window.removeEventListener('offline', this.offlineHandler);
      if (this.focusHandler) document.removeEventListener('visibilitychange', this.focusHandler);
    }
    this.onlineHandler = null;
    this.offlineHandler = null;
    this.focusHandler = null;
    this.isSyncing = false;
    useSyncStore.getState().reset();
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(event: SyncEvent): void {
    for (const l of this.listeners) {
      try {
        l(event);
      } catch {
        /* listener errors são isolados */
      }
    }
  }

  async syncNow(): Promise<void> {
    if (!this.started) return;

    if (this.isSyncing) {
      this.syncRequested = true;
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      useSyncStore.getState().setOnline(false);
      return;
    }

    this.syncRequested = false;
    this.isSyncing = true;

    useSyncStore.getState().setStatus('syncing');
    this.emit({ type: 'sync.started' });

    try {
      let appliedTotal: string[] = [];
      let hadError = false;

      // Loop até não haver mais batches elegíveis
      // Limite de segurança para não loop infinito em estados estranhos
      for (let i = 0; i < 10; i++) {
        const batch = await this.pickBatch();
        if (batch.length === 0) break;

        const { applied, rejectedCount, hadError: batchHadError } = await this.processBatch(batch);
        appliedTotal = appliedTotal.concat(applied);
        if (batchHadError) hadError = true;

        // Se ainda há mais ops elegíveis, espera 1s antes do próximo batch
        const more = await this.hasMoreEligible();
        if (more) {
          await new Promise((r) => setTimeout(r, BETWEEN_BATCHES_MS));
        } else {
          break;
        }

        if (rejectedCount > 0 && !more) break;
      }

      useSyncStore.getState().setLastSyncAt(Date.now());
      useSyncStore.getState().setStatus(hadError ? 'error' : 'idle');
      useSyncStore.getState().setLastError(hadError ? 'Algumas operações falharam' : null);
      this.emit({ type: 'sync.finished', applied: appliedTotal });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      useSyncStore.getState().setStatus('error');
      useSyncStore.getState().setLastError(message);
      this.emit({ type: 'sync.failed', error: message });

    } finally {
      try {
        await this.refreshCounts();
      } finally {
        this.isSyncing = false;

        const shouldSyncAgain =
          this.started && this.syncRequested;

        this.syncRequested = false;

        if (shouldSyncAgain) {
          void this.syncNow();
        } else {
          this.scheduleNext();
        }
      }
    }
  }

  private async pickBatch(): Promise<OutboxOp[]> {
    const now = Date.now();
    // Lê todas as ops em estado não-terminal e filtra elegíveis
    const candidates = await db.outbox
      .where('status')
      .anyOf(['pending', 'failed'])
      .toArray();
    const eligible = candidates
      .filter((op) => isEligible(op, now))
      .sort((a, b) => a.createdAt - b.createdAt)
      .slice(0, BATCH_SIZE);
    return eligible;
  }

  private async hasMoreEligible(): Promise<boolean> {
    const now = Date.now();
    const candidates = await db.outbox
      .where('status')
      .anyOf(['pending', 'failed'])
      .toArray();
    return candidates.some((op) => isEligible(op, now));
  }

  private async processBatch(batch: OutboxOp[]): Promise<{
    applied: string[];
    rejectedCount: number;
    hadError: boolean;
  }> {
    // Marca como syncing
    const now = Date.now();
    await db.outbox.bulkUpdate(
      batch.map((op) => ({
        key: op.id,
        changes: { status: 'syncing', attempts: op.attempts + 1, updatedAt: now },
      })),
    );

    const operations: SyncOperation[] = batch.map((op) => {
      return {
        op_id: op.id,
        idempotency_key: op.idempotencyKey,
        type: op.type,
        payload: op.payload,
      } as SyncOperation;
    });

    const applied: string[] = [];
    let rejectedCount = 0;
    let hadError = false;

    try {
      const { results } = await postSync(operations);

      for (let i = 0; i < batch.length; i++) {
        const op = batch[i]!;
        const result = results[i];
        if (!result) {
          // Servidor devolveu menos results que ops — não devia acontecer
          await this.markFailed(op, { code: 'missing_result' });
          hadError = true;
          continue;
        }

        switch (result.status) {
          case 'applied':
          case 'duplicate':
            await this.markSynced(op);
            applied.push(op.id);
            this.emit({ type: 'op.applied', op, result: result.result });
            break;
          case 'rejected':
            await this.markRejected(op, {
              code: result.error?.code ?? 'rejected',
              message: result.error?.message,
            });
            rejectedCount += 1;
            this.emit({
              type: 'op.rejected',
              op,
              error: { code: result.error?.code ?? 'rejected', message: result.error?.message },
            });
            break;
          case 'deferred':
            // Reagenda com delay curto
            await db.outbox.update(op.id, {
              status: 'pending',
              nextAttemptAt: Date.now() + DEFERRED_DELAY_MS,
              updatedAt: Date.now(),
            });
            break;
        }
      }
    } catch (err) {
      hadError = true;
      if (err instanceof ApiError) {
        if (err.status === 429) {
          // Rate limit do /sync — backoff longo
          for (const op of batch) {
            await db.outbox.update(op.id, {
              status: 'pending',
              nextAttemptAt: Date.now() + RATE_LIMIT_DELAY_MS,
              updatedAt: Date.now(),
            });
          }
          this.emit({ type: 'sync.failed', error: 'rate_limited' });
          return { applied: [], rejectedCount: 0, hadError: true };
        }
        if (err.status === 401) {
          // Sessão expirou — não insistir
          for (const op of batch) {
            await db.outbox.update(op.id, {
              status: 'pending',
              nextAttemptAt: Date.now() + RATE_LIMIT_DELAY_MS,
              updatedAt: Date.now(),
            });
          }
          this.emit({ type: 'sync.failed', error: 'session_expired' });
          return { applied: [], rejectedCount: 0, hadError: true };
        }
      }
      // Falha transitória — marca como failed com backoff
      for (const op of batch) {
        await this.markFailed(op, {
          code: err instanceof ApiError ? err.code : 'network_error',
          message: err instanceof Error ? err.message : undefined,
        });
      }
    }

    return { applied, rejectedCount, hadError };
  }

  private async markSynced(op: OutboxOp): Promise<void> {
    await db.outbox.update(op.id, {
      status: 'synced',
      updatedAt: Date.now(),
    });
  }

  private async markRejected(
    op: OutboxOp,
    error: { code: string; message?: string },
  ): Promise<void> {
    await db.outbox.update(op.id, {
      status: 'rejected',
      lastError: error,
      updatedAt: Date.now(),
    });
  }

  private async markFailed(
    op: OutboxOp,
    error: { code: string; message?: string },
  ): Promise<void> {
    const attempts = op.attempts + 1;
    const terminal = attempts >= MAX_ATTEMPTS;
    const nextAttemptAt = terminal ? 0 : Date.now() + computeBackoff(attempts);

    await db.outbox.update(op.id, {
      status: terminal ? 'failed' : 'pending',
      attempts,
      nextAttemptAt,
      lastError: error,
      updatedAt: Date.now(),
    });

    this.emit({ type: 'op.failed', op, error });
  }

  private async refreshCounts(): Promise<void> {
    const pending = await db.outbox.where('status').anyOf(['pending', 'syncing']).count();
    const failed = await db.outbox.where('status').equals('failed').count();
    useSyncStore.getState().setCounts(pending, failed);
  }

  private scheduleNext(): void {
    if (!this.started) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      void this.syncNow();
    }, PERIODIC_INTERVAL_MS);
  }
}

export const syncManager = new SyncManager();