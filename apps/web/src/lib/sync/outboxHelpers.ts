import type { OutboxOp, OutboxOpType } from "../db/dexie";

/** Backoff: 5s, 15s, 45s, 2m, 5m. Após 5 tentativas → failed terminal. */
const BACKOFF_MS = [5_000, 15_000, 45_000, 120_000, 300_000] as const;
export const MAX_ATTEMPTS = BACKOFF_MS.length;
export const BATCH_SIZE = 20;

export function computeBackoff(attempts: number): number {
  return BACKOFF_MS[Math.min(attempts, BACKOFF_MS.length - 1)]!;
}

/** Op elegível para envio agora? */
export function isEligible(op: OutboxOp, now = Date.now()): boolean {
  if (op.status === "pending") return op.nextAttemptAt <= now;
  if (op.status === "failed" && op.attempts < MAX_ATTEMPTS) {
    return op.nextAttemptAt <= now;
  }
  return false;
}

/** Op terminal (não deve ser retentada automaticamente). */
export function isTerminal(op: OutboxOp): boolean {
  return op.status === "synced" || op.status === "rejected";
}

/** Cria payload vazio (default). */
export function newOpPayload(): Record<string, unknown> {
  return {};
}

export interface EnqueueInput {
  ownerId: string;
  type: OutboxOpType;
  payload: Record<string, unknown>;
  localPost?: OutboxOp["localPost"];
}

export function makeOutboxOp(input: EnqueueInput): OutboxOp {
  const id = crypto.randomUUID();
  const now = Date.now();
  return {
    id,
    ownerId: input.ownerId,
    idempotencyKey: id,
    type: input.type,
    payload: input.payload,
    localPost: input.localPost,
    status: "pending",
    attempts: 0,
    nextAttemptAt: now,
    createdAt: now,
    updatedAt: now,
  };
}
