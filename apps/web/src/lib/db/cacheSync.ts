import type { GospelCard } from "../api/cards";
import type { Post } from "../api/posts";
import { db } from "./dexie";

export async function cacheCards(cards: GospelCard[]): Promise<void> {
  if (cards.length === 0) return;
  const now = Date.now();
  await db.cards.bulkPut(cards.map((c) => ({ ...c, cachedAt: now })));
}

export async function readCachedCards(): Promise<GospelCard[]> {
  const rows = await db.cards.orderBy("orderIndex").toArray();
  return rows.map(({ cachedAt: _c, ...rest }) => rest);
}

export async function readCachedCard(slug: string): Promise<GospelCard | null> {
  const row = await db.cards.get(slug);
  if (!row) return null;
  const { cachedAt: _c, ...rest } = row;
  return rest;
}

export interface FeedKeyParams {
  ownerId: string;
  limit?: number;
  filter: string;
  category?: string | null;
  gospelCardId?: string | null;
  cursor?: string | null;
}

export function feedKey(params: FeedKeyParams): string {
  return JSON.stringify([
    "feed-v5",
    params.ownerId,
    params.filter,
    params.category ?? null,
    params.gospelCardId ?? null,
    params.limit ?? null,
    params.cursor ?? null,
  ]);
}

export async function cacheFeed(
  key: string,
  posts: Post[],
  nextCursor: string | null,
  total?: number,
): Promise<void> {
  await db.feeds.put({
    key,
    posts,
    nextCursor,
    ...(total === undefined ? {} : { total }),
    cachedAt: Date.now(),
  });
}

export async function readCachedFeed(key: string): Promise<{
  posts: Post[];
  nextCursor: string | null;
  total?: number;
} | null> {
  const row = await db.feeds.get(key);
  if (!row) return null;
  return {
    posts: row.posts,
    nextCursor: row.nextCursor,
    ...(row.total === undefined ? {} : { total: row.total }),
  };
}
