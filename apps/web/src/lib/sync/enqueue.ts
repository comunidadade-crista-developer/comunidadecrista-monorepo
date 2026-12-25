import type { Post } from "../api/posts";
import { getActiveOwnerId } from "../auth/sessionOwner";
import { db, type OutboxOpType } from "../db/dexie";
import { ownedOutbox } from "../db/ownedOutbox";
import { syncManager } from "./syncManager";
import { makeOutboxOp } from "./outboxHelpers";

export interface EnqueueParams {
  ownerId: string;
  type: OutboxOpType;
  payload: Record<string, unknown>;
  localPost?: Post;
}

/** Guarda sempre com o proprietário capturado pela acção do utilizador. */
export async function enqueueOp(params: EnqueueParams): Promise<string> {
  if (getActiveOwnerId() !== params.ownerId) {
    throw new Error("Sessão alterada. Inicia sessão novamente.");
  }
  const op = makeOutboxOp(params);
  if (params.type === "post.report" || params.type === "post.unreport") {
    // Duas abas podem abrir o mesmo menu antes de a live query actualizar.
    await db.transaction("rw", db.outbox, async () => {
      if (getActiveOwnerId() !== params.ownerId)
        throw new Error("Sessão alterada.");
      const pending = await ownedOutbox(params.ownerId)
        .filter(
          (entry) =>
            (entry.type === "post.report" || entry.type === "post.unreport") &&
            entry.payload.postId === params.payload.postId &&
            (entry.status === "pending" || entry.status === "syncing"),
        )
        .first();
      if (pending) throw new Error("Pedido de denúncia já pendente.");
      await db.outbox.put(op);
    });
  } else {
    await db.outbox.put(op);
  }
  void syncManager.syncNow();
  return op.id;
}

/** Não permite apagar operações de outra conta ou em trânsito. */
export async function removeOp(id: string): Promise<void> {
  const ownerId = getActiveOwnerId();
  if (!ownerId) return;
  await db.transaction("rw", db.outbox, async () => {
    const op = await db.outbox.get(id);
    if (getActiveOwnerId() !== ownerId || op?.ownerId !== ownerId) return;
    if (op.status !== "failed" && op.status !== "rejected") return;
    await db.outbox.delete(id);
  });
}

/** Forçar retry manual da própria operação falhada. */
export async function retryOp(id: string): Promise<void> {
  const ownerId = getActiveOwnerId();
  if (!ownerId) return;
  await db.transaction("rw", db.outbox, async () => {
    const op = await db.outbox.get(id);
    if (getActiveOwnerId() !== ownerId || op?.ownerId !== ownerId) return;
    if (op.status !== "failed") return;
    await db.outbox.update(id, {
      status: "pending",
      attempts: 0,
      nextAttemptAt: Date.now(),
      lastError: undefined,
      updatedAt: Date.now(),
    });
  });
  void syncManager.syncNow();
}
