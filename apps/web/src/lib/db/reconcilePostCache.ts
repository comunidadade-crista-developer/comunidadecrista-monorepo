import { applyPostEffect, type PostEffect } from '../sync/postEffects';
import { db } from './dexie';

/** Chamado na mesma transacção que termina a operação da outbox. */
export async function reconcilePostCache(ownerId: string, effect: PostEffect): Promise<void> {
  await db.feeds.toCollection().modify((row) => {
    let key: unknown;
    try { key = JSON.parse(row.key); } catch { return false; }
    if (!Array.isArray(key) || key[0] !== 'feed-v5' || key[1] !== ownerId) return false;
    row.posts = applyPostEffect(row.posts, effect, String(key[2]));
  });
}
