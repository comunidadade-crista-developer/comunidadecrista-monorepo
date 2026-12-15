import type { SyncOperation } from '@comunidade/shared';
import { ApiError } from '../api/client';
import { getActiveOwnerId } from '../auth/sessionOwner';
import { ownedOutbox } from '../db/ownedOutbox';
import { postSync } from '../api/sync';
import { db, type OutboxOp } from '../db/dexie';
import { useSyncStore } from '../stores/syncStore';
import { recoverInterruptedOps, withOutboxLock } from './outboxRecovery';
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
  private generation = 0;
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
    this.generation += 1;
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
    // O ciclo em curso conserva o lock até sair do seu finally.
    useSyncStore.getState().reset();
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(event: SyncEvent): void {
    if ('op' in event && (!event.op.ownerId || event.op.ownerId !== getActiveOwnerId())) return;
    for (const l of this.listeners) {
      try {
        l(event);
      } catch {
        /* listener errors são isolados */
      }
    }
  }

  private isCurrent(ownerId: string, generation: number): boolean {
    return this.started && this.generation === generation && getActiveOwnerId() === ownerId;
  }

  async syncNow(): Promise<void> {
    if (!this.started) return;
    const ownerId = getActiveOwnerId();
    if (!ownerId) return;
    const generation = this.generation;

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
      await withOutboxLock(ownerId, async () => {
        if (!this.isCurrent(ownerId, generation)) return;
        if (!navigator.onLine) {
          useSyncStore.getState().setOnline(false);
          useSyncStore.getState().setStatus('idle');
          return;
        }
        await recoverInterruptedOps(ownerId);
        if (!this.isCurrent(ownerId, generation)) return;
        let appliedTotal: string[] = [];
        let hadError = false;

        // Loop até não haver mais batches elegíveis
        // Limite de segurança para não loop infinito em estados estranhos
        for (let i = 0; i < 10; i++) {
          if (!this.isCurrent(ownerId, generation)) break;
          const batch = await this.pickBatch(ownerId);
          if (batch.length === 0 || !this.isCurrent(ownerId, generation)) break;

          const { applied, rejectedCount, hadError: batchHadError, sessionChanged } =
            await this.processBatch(batch, ownerId, generation);
          if (sessionChanged || !this.isCurrent(ownerId, generation)) break;
          appliedTotal = appliedTotal.concat(applied);
          if (batchHadError) hadError = true;

          // Se ainda há mais ops elegíveis, espera 1s antes do próximo batch
          const more = await this.hasMoreEligible(ownerId);
          if (more) {
            await new Promise((r) => setTimeout(r, BETWEEN_BATCHES_MS));
          } else {
            break;
          }

          if (rejectedCount > 0 && !more) break;
        }

        if (!this.isCurrent(ownerId, generation)) return;
        useSyncStore.getState().setLastSyncAt(Date.now());
        useSyncStore.getState().setStatus(hadError ? 'error' : 'idle');
        useSyncStore.getState().setLastError(hadError ? 'Algumas operações falharam' : null);
        this.emit({ type: 'sync.finished', applied: appliedTotal });
      });
    } catch (err) {
      if (!this.isCurrent(ownerId, generation)) return;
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

  private async pickBatch(ownerId: string): Promise<OutboxOp[]> {
    const now = Date.now();
    // Lê todas as ops em estado não-terminal e filtra elegíveis
    const candidates = await ownedOutbox(ownerId)
      .filter((op) => op.status === 'pending' || op.status === 'failed')
      .toArray();
    const eligible = candidates
      .filter((op) => isEligible(op, now))
      .sort((a, b) => a.createdAt - b.createdAt)
      .slice(0, BATCH_SIZE);
    return eligible;
  }

  private async hasMoreEligible(ownerId: string): Promise<boolean> {
    const now = Date.now();
    const candidates = await ownedOutbox(ownerId)
      .filter((op) => op.status === 'pending' || op.status === 'failed')
      .toArray();
    return candidates.some((op) => isEligible(op, now));
  }

  private async processBatch(
    batch: OutboxOp[],
    ownerId: string,
    generation: number,
  ): Promise<{
    applied: string[];
    rejectedCount: number;
    hadError: boolean;
    sessionChanged?: boolean;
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
      if (!this.isCurrent(ownerId, generation)) {
        throw new ApiError(0, 'account_changed');
      }
      const { results } = await postSync(operations, ownerId);

      for (let i = 0; i < batch.length; i++) {
        const op = batch[i]!;
        const result = results.find((entry) => entry.op_id === op.id);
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
            if (this.isCurrent(ownerId, generation)) {
              this.emit({ type: 'op.applied', op, result: result.result });
            }
            break;
          case 'rejected':
            await this.markRejected(op, {
              code: result.error?.code ?? 'rejected',
              message: result.error?.message,
            });
            rejectedCount += 1;
            if (this.isCurrent(ownerId, generation)) {
              this.emit({
                type: 'op.rejected',
                op,
                error: { code: result.error?.code ?? 'rejected', message: result.error?.message },
              });
            }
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
        if (err.code === 'account_changed') {
          // Não punir a fila por uma troca de sessão; preservar a idempotência.
          await db.outbox.bulkUpdate(batch.map((op) => ({
            key: op.id,
            changes: {
              status: op.status,
              attempts: op.attempts,
              nextAttemptAt: op.nextAttemptAt,
              updatedAt: Date.now(),
            },
          })));
          return { applied: [], rejectedCount: 0, hadError: false, sessionChanged: true };
        }
        if (err.status === 429) {
          // Rate limit do /sync — backoff longo
          for (const op of batch) {
            await db.outbox.update(op.id, {
              status: 'pending',
              nextAttemptAt: Date.now() + RATE_LIMIT_DELAY_MS,
              updatedAt: Date.now(),
            });
          }
          if (this.isCurrent(ownerId, generation)) {
            this.emit({ type: 'sync.failed', error: 'rate_limited' });
          }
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
          if (this.isCurrent(ownerId, generation)) {
            this.emit({ type: 'sync.failed', error: 'session_expired' });
          }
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
    const ownerId = getActiveOwnerId();
    const generation = this.generation;
    if (!ownerId || !this.started) return;
    const ops = await ownedOutbox(ownerId).toArray();
    if (!this.isCurrent(ownerId, generation)) return;
    useSyncStore.getState().setCounts(
      ops.filter((op) => op.status === 'pending' || op.status === 'syncing').length,
      ops.filter((op) => op.status === 'failed').length,
    );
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