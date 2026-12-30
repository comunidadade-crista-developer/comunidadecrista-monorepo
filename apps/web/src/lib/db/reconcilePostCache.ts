import { applyPostEffect, type PostEffect } from "../sync/postEffects";
import { db } from "./dexie";
import type { Post } from "../api/posts";
import {
  matchesCreatedPost,
  prependCreatedPost,
} from "../sync/createdPostEffect";

/** Chamado na mesma transacção que termina a operação da outbox. */
export async function reconcilePostCache(
  ownerId: string,
  effect: PostEffect,
): Promise<void> {
  await db.feeds.toCollection().modify((row) => {
    let key: unknown;
    try {
      key = JSON.parse(row.key);
    } catch {
      return false;
    }
    if (!Array.isArray(key) || key[0] !== "feed-v5" || key[1] !== ownerId)
      return false;
    row.posts = applyPostEffect(row.posts, effect, String(key[2]));
  });
}

/** Inserir apenas em primeiras páginas recentes já guardadas e compatíveis. */
export async function reconcileCreatedPost(
  ownerId: string,
  post: Post,
): Promise<void> {
  await db.feeds.toCollection().modify((row) => {
    let key: unknown;
    try {
      key = JSON.parse(row.key);
    } catch {
      return false;
    }
    if (
      !Array.isArray(key) ||
      key[0] !== "feed-v5" ||
      key[1] !== ownerId ||
      key[6] !== null
    )
      return false;
    if (!matchesCreatedPost(post, key[2], key[3], key[4])) return false;
    row.posts = prependCreatedPost(row.posts, post);
  });
}
