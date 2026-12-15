import { db } from './dexie';

/** A consulta pelo índice exclui também os registos legados (ownerId null). */
export function ownedOutbox(ownerId: string) {
  return db.outbox.where('ownerId').equals(ownerId);
}
