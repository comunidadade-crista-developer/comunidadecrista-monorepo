import { reconcileReportCache } from "../db/reconcileReportCache";
import { CreatePostResponse, SyncOperation } from "@comunidade/shared";
import { ApiError } from "../api/client";
import { getActiveOwnerId } from "../auth/sessionOwner";
import { ownedOutbox } from "../db/ownedOutbox";
import { postSync } from "../api/sync";
import { db, type OutboxOp } from "../db/dexie";
import { useSyncStore } from "../stores/syncStore";
import { recordUnderstanding } from "../db/confirmedUnderstanding";
import {
  reconcileCreatedPost,
  reconcilePostCache,
} from "../db/reconcilePostCache";
import { interactionTarget, settledPostEffect } from "./postEffects";
import { recoverInterruptedOps, withOutboxLock } from "./outboxRecovery";
import {
  BATCH_SIZE,
  MAX_ATTEMPTS,
  computeBackoff,
  isEligible,
} from "./outboxHelpers";

const PERIODIC_INTERVAL_MS = 30_000;
const BETWEEN_BATCHES_MS = 1_000;
const DEFERRED_DELAY_MS = 2_000;
const RATE_LIMIT_DELAY_MS = 60_000;
/** Toques próximos (ex.: vários Améns) seguem no mesmo pedido /sync. */
const COALESCE_DELAY_MS = 1_500;
/** Tecto de segurança para um Retry-After inesperado (janela do /sync: 1 h). */
const MAX_RETRY_AFTER_S = 3_600;

function retryDelayMs(retryAfter: number | undefined): number {
  return retryAfter && retryAfter > 0
    ? Math.min(retryAfter, MAX_RETRY_AFTER_S) * 1_000
    : RATE_LIMIT_DELAY_MS;
}

type Listener = (event: SyncEvent) => void;

export type SyncEvent =
  | { type: "sync.started" }
  | { type: "sync.finished"; applied: string[] }
  | { type: "sync.failed"; error: string }
  | { type: "op.applied"; op: OutboxOp; result: unknown }
  | {
      type: "op.rejected";
      op: OutboxOp;
      error: { code: string; message?: string };
    }
  | {
      type: "op.failed";
      op: OutboxOp;
      error: { code: string; message?: string };
    };

class SyncManager {
  private started = false;
  private isSyncing = false;
  private syncRequested = false;
  private generation = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private coalesceTimer: ReturnType<typeof setTimeout> | null = null;
  /** Após um 429 do /sync não há novos pedidos antes deste instante. */
  private pausedUntil = 0;
  private listeners = new Set<Listener>();
  private onlineHandler: (() => void) | null = null;
  private offlineHandler: (() => void) | null = null;
  private focusHandler: (() => void) | null = null;

  start(): void {
    if (this.started) return;
    this.started = true;

    if (typeof window !== "undefined") {
      this.onlineHandler = () => {
        useSyncStore.getState().setOnline(true);
        void this.syncNow();
      };
      this.offlineHandler = () => {
        useSyncStore.getState().setOnline(false);
      };
      this.focusHandler = () => {
        if (document.visibilityState === "visible") {
          void this.syncNow();
        }
      };
      window.addEventListener("online", this.onlineHandler);
      window.addEventListener("offline", this.offlineHandler);
      document.addEventListener("visibilitychange", this.focusHandler);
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
    this.clearCoalesceTimer();
    this.pausedUntil = 0;
    if (typeof window !== "undefined") {
      if (this.onlineHandler)
        window.removeEventListener("online", this.onlineHandler);
      if (this.offlineHandler)
        window.removeEventListener("offline", this.offlineHandler);
      if (this.focusHandler)
        document.removeEventListener("visibilitychange", this.focusHandler);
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
    if (
      "op" in event &&
      (!event.op.ownerId || event.op.ownerId !== getActiveOwnerId())
    )
      return;
    for (const l of this.listeners) {
      try {
        l(event);
      } catch {
        /* listener errors são isolados */
      }
    }
  }

  private isCurrent(ownerId: string, generation: number): boolean {
    return (
      this.started &&
      this.generation === generation &&
      getActiveOwnerId() === ownerId
    );
  }

  /**
   * Pedido de sincronização após uma acção do utilizador. O temporizador não é
   * reiniciado por novas acções, para o envio nunca ser adiado indefinidamente.
   */
  requestSync(): void {
    if (!this.started || this.coalesceTimer) return;
    this.coalesceTimer = setTimeout(() => {
      this.coalesceTimer = null;
      void this.syncNow();
    }, COALESCE_DELAY_MS);
  }

  private clearCoalesceTimer(): void {
    if (this.coalesceTimer) {
      clearTimeout(this.coalesceTimer);
      this.coalesceTimer = null;
    }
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

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      useSyncStore.getState().setOnline(false);
      return;
    }

    if (Date.now() < this.pausedUntil) {
      this.scheduleNext();
      return;
    }

    this.clearCoalesceTimer();
    this.syncRequested = false;
    this.isSyncing = true;

    useSyncStore.getState().setStatus("syncing");
    this.emit({ type: "sync.started" });

    try {
      await withOutboxLock(ownerId, async () => {
        if (!this.isCurrent(ownerId, generation)) return;
        if (!navigator.onLine) {
          useSyncStore.getState().setOnline(false);
          useSyncStore.getState().setStatus("idle");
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

          const {
            applied,
            rejectedCount,
            hadError: batchHadError,
            sessionChanged,
            rateLimited,
          } = await this.processBatch(batch, ownerId, generation);
          if (sessionChanged || !this.isCurrent(ownerId, generation)) break;
          appliedTotal = appliedTotal.concat(applied);
          if (batchHadError) hadError = true;
          if (rateLimited) break;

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
        useSyncStore.getState().setStatus(hadError ? "error" : "idle");
        useSyncStore
          .getState()
          .setLastError(hadError ? "Algumas operações falharam" : null);
        this.emit({ type: "sync.finished", applied: appliedTotal });
      });
    } catch (err) {
      if (!this.isCurrent(ownerId, generation)) return;
      const message = err instanceof Error ? err.message : String(err);
      useSyncStore.getState().setStatus("error");
      useSyncStore.getState().setLastError(message);
      this.emit({ type: "sync.failed", error: message });
    } finally {
      try {
        await this.refreshCounts();
      } finally {
        this.isSyncing = false;
        const again = this.started && this.syncRequested;
        this.syncRequested = false;
        if (again && navigator.onLine) void this.syncNow();
        else this.scheduleNext();
      }
    }
  }

  private async pickBatch(ownerId: string): Promise<OutboxOp[]> {
    const now = Date.now();
    const candidates = await ownedOutbox(ownerId)
      .filter((op) => op.status === "pending" || op.status === "failed")
      .toArray();
    // Não ultrapassar uma intenção anterior do mesmo post durante backoff.
    const seen = new Set<string>();
    return candidates
      .sort((a, b) => a.createdAt - b.createdAt)
      .filter((op) => {
        if (op.status === "failed" && op.attempts >= MAX_ATTEMPTS) return false;
        const target = interactionTarget(op);
        if (target && seen.has(target)) return false;
        if (target) seen.add(target);
        return isEligible(op, now);
      })
      .slice(0, BATCH_SIZE);
  }

  private async hasMoreEligible(ownerId: string): Promise<boolean> {
    return (await this.pickBatch(ownerId)).length > 0;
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
    rateLimited?: boolean;
  }> {
    // Validar uma a uma: uma operação inválida (ex.: criada por uma versão
    // antiga) não pode fazer falhar o lote inteiro.
    const sendable: OutboxOp[] = [];
    const operations: SyncOperation[] = [];
    let rejectedCount = 0;

    for (const op of batch) {
      const candidate = {
        op_id: op.id,
        idempotency_key: op.idempotencyKey,
        type: op.type,
        payload: op.payload,
      };
      if (SyncOperation.safeParse(candidate).success) {
        sendable.push(op);
        operations.push(candidate as SyncOperation);
        continue;
      }
      const error = { code: "invalid_operation" };
      await this.markRejected(op, error);
      rejectedCount += 1;
      if (this.isCurrent(ownerId, generation)) {
        this.emit({ type: "op.rejected", op, error });
      }
    }

    if (sendable.length === 0) {
      return { applied: [], rejectedCount, hadError: false };
    }

    // Marca como syncing
    const now = Date.now();
    await db.outbox.bulkUpdate(
      sendable.map((op) => ({
        key: op.id,
        changes: {
          status: "syncing",
          attempts: op.attempts + 1,
          updatedAt: now,
        },
      })),
    );

    const applied: string[] = [];
    let hadError = false;

    try {
      if (!this.isCurrent(ownerId, generation)) {
        throw new ApiError(0, "account_changed");
      }
      const { results } = await postSync(operations, ownerId);

      for (const op of sendable) {
        const result = results.find((entry) => entry.op_id === op.id);
        if (!result) {
          // Servidor devolveu menos results que ops — não devia acontecer
          await this.markFailed(op, { code: "missing_result" });
          hadError = true;
          continue;
        }

        switch (result.status) {
          case "applied":
          case "duplicate": {
            let confirmed = result.result;
            if (op.type === "post.create") {
              const creation = CreatePostResponse.safeParse(confirmed);
              if (
                !creation.success ||
                !creation.data.post.isMine ||
                creation.data.status !== creation.data.post.status ||
                (creation.data.post.creationKey !== undefined &&
                  creation.data.post.creationKey !== op.idempotencyKey)
              ) {
                // Uma confirmação incoerente não pode concluir a operação local.
                // Servidores anteriores ainda podem omitir creationKey.
                await this.markFailed(op, { code: "invalid_context" });
                hadError = true;
                break;
              }
              confirmed = creation.data;
            }
            await this.markSynced(op, confirmed);
            applied.push(op.id);
            if (this.isCurrent(ownerId, generation)) {
              this.emit({ type: "op.applied", op, result: confirmed });
            }
            break;
          }
          case "rejected":
            await this.markRejected(op, {
              code: result.error?.code ?? "rejected",
              message: result.error?.message,
            });
            rejectedCount += 1;
            if (this.isCurrent(ownerId, generation)) {
              this.emit({
                type: "op.rejected",
                op,
                error: {
                  code: result.error?.code ?? "rejected",
                  message: result.error?.message,
                },
              });
            }
            break;
          case "deferred":
            if (result.error?.code === "internal") {
              // Falha do servidor nesta operação: conta como tentativa.
              await this.markFailed(op, { code: "internal" });
              hadError = true;
            } else if (result.error?.code === "rate_limited") {
              await this.postpone(op, retryDelayMs(result.error.retryAfter), {
                code: "rate_limited",
              });
            } else {
              // Adiada sem culpa da operação: não consome tentativas.
              await this.postpone(op, DEFERRED_DELAY_MS);
            }
            break;
        }
      }
    } catch (err) {
      hadError = true;
      if (err instanceof ApiError) {
        if (err.code === "account_changed") {
          // Não punir a fila por uma troca de sessão; preservar a idempotência.
          await db.outbox.bulkUpdate(
            sendable.map((op) => ({
              key: op.id,
              changes: {
                status: op.status,
                attempts: op.attempts,
                nextAttemptAt: op.nextAttemptAt,
                updatedAt: Date.now(),
              },
            })),
          );
          return {
            applied: [],
            rejectedCount: 0,
            hadError: false,
            sessionChanged: true,
          };
        }
        if (err.status === 429) {
          // Rate limit do /sync — respeitar o Retry-After sem gastar tentativas
          const delay = retryDelayMs(err.retryAfter);
          for (const op of sendable) await this.postpone(op, delay);
          if (this.isCurrent(ownerId, generation)) {
            this.pausedUntil = Date.now() + delay;
            this.emit({ type: "sync.failed", error: "rate_limited" });
          }
          return {
            applied: [],
            rejectedCount,
            hadError: true,
            rateLimited: true,
          };
        }
        if (err.status === 401) {
          // Sessão expirou — não insistir
          for (const op of sendable) {
            await this.postpone(op, RATE_LIMIT_DELAY_MS);
          }
          if (this.isCurrent(ownerId, generation)) {
            this.emit({ type: "sync.failed", error: "session_expired" });
          }
          return { applied: [], rejectedCount, hadError: true };
        }
      }
      // Falha transitória — marca como failed com backoff
      for (const op of sendable) {
        await this.markFailed(op, {
          code: err instanceof ApiError ? err.code : "network_error",
          message: err instanceof Error ? err.message : undefined,
        });
      }
    }

    return { applied, rejectedCount, hadError };
  }

  /** Volta a "pending" sem consumir a tentativa marcada no envio. */
  private async postpone(
    op: OutboxOp,
    delayMs: number,
    lastError?: { code: string },
  ): Promise<void> {
    await db.transaction("rw", db.outbox, async () => {
      const current = await db.outbox.get(op.id);
      if (current?.status !== "syncing") return;
      await db.outbox.update(op.id, {
        status: "pending",
        attempts: op.attempts,
        nextAttemptAt: Date.now() + delayMs,
        lastError,
        updatedAt: Date.now(),
      });
    });
  }

  private async markSynced(op: OutboxOp, result: unknown): Promise<void> {
    const effect = settledPostEffect(op, "applied", result);
    await db.transaction(
      "rw",
      db.outbox,
      db.feeds,
      db.studyProgress,
      db.reportPages,
      async () => {
        if (effect && op.ownerId) {
          await reconcilePostCache(op.ownerId, effect);
          await reconcileReportCache(op.ownerId, effect);
        }
        const creation =
          op.type === "post.create"
            ? CreatePostResponse.safeParse(result)
            : undefined;
        const post = creation?.success ? creation.data.post : undefined;
        if (op.ownerId && post?.isMine) {
          await reconcileCreatedPost(op.ownerId, post);
          if (post.category === "entendimento" && post.gospelCardSlug) {
            await recordUnderstanding(
              op.ownerId,
              post.gospelCardSlug,
              post.publishedAt !== null,
              post.status === "pending_review",
            );
          }
        }
        await db.outbox.update(op.id, {
          status: "synced",
          updatedAt: Date.now(),
          lastError: undefined,
        });
      },
    );
  }

  private async markRejected(
    op: OutboxOp,
    error: { code: string; message?: string },
  ): Promise<void> {
    const effect = settledPostEffect(op, "rejected", error);
    await db.transaction("rw", db.outbox, db.feeds, async () => {
      if (effect && op.ownerId) await reconcilePostCache(op.ownerId, effect);
      await db.outbox.update(op.id, {
        status: "rejected",
        lastError: error,
        updatedAt: Date.now(),
      });
    });
  }

  private async markFailed(
    op: OutboxOp,
    error: { code: string; message?: string },
  ): Promise<void> {
    const attempts = op.attempts + 1;
    const terminal = attempts >= MAX_ATTEMPTS;
    const nextAttemptAt = terminal ? 0 : Date.now() + computeBackoff(attempts);

    const changed = await db.transaction("rw", db.outbox, async () => {
      // Uma falha local ao processar outro resultado não deve reabrir ops já concluídas.
      const current = await db.outbox.get(op.id);
      if (current?.status !== "syncing") return false;
      await db.outbox.update(op.id, {
        status: terminal ? "failed" : "pending",
        attempts,
        nextAttemptAt,
        lastError: error,
        updatedAt: Date.now(),
      });
      return true;
    });
    if (changed) this.emit({ type: "op.failed", op, error });
  }

  private async refreshCounts(): Promise<void> {
    const ownerId = getActiveOwnerId();
    const generation = this.generation;
    if (!ownerId || !this.started) return;
    const ops = await ownedOutbox(ownerId).toArray();
    if (!this.isCurrent(ownerId, generation)) return;
    useSyncStore
      .getState()
      .setCounts(
        ops.filter((op) => op.status === "pending" || op.status === "syncing")
          .length,
        ops.filter((op) => op.status === "failed").length,
      );
  }

  private scheduleNext(): void {
    if (!this.started) return;
    if (this.timer) clearTimeout(this.timer);
    const pause = this.pausedUntil - Date.now();
    this.timer = setTimeout(
      () => {
        void this.syncNow();
      },
      pause > 0 ? pause : PERIODIC_INTERVAL_MS,
    );
  }
}

export const syncManager = new SyncManager();
