import { db } from "../db/dexie";
import { ownedOutbox } from "../db/ownedOutbox";

/** Todos os escritores do SyncManager devem usar este lock por conta. */
export async function withOutboxLock(
  ownerId: string,
  work: () => Promise<void>,
): Promise<void> {
  if (typeof navigator === "undefined" || !navigator.locks) {
    // Sem exclusão mútua não podemos distinguir um envio activo de um interrompido.
    throw new Error(
      "Sincronização requer um navegador com Web Locks e contexto seguro.",
    );
  }
  await navigator.locks.request(
    `comunidade-crista:outbox:${ownerId}`,
    { mode: "exclusive" },
    work,
  );
}

/** Operações já enviadas guardam texto do utilizador: não ficam para sempre. */
const SYNCED_RETENTION_MS = 24 * 60 * 60 * 1000;

/** Chamar apenas dentro do lock exclusivo, antes de seleccionar o primeiro batch. */
export async function recoverInterruptedOps(ownerId: string): Promise<void> {
  await db.transaction("rw", db.outbox, async () => {
    const now = Date.now();
    await ownedOutbox(ownerId)
      .filter((op) => op.status === "syncing")
      .modify({ status: "pending", nextAttemptAt: now, updatedAt: now });
    await ownedOutbox(ownerId)
      .filter(
        (op) =>
          op.status === "synced" && op.updatedAt < now - SYNCED_RETENTION_MS,
      )
      .delete();
  });
}
