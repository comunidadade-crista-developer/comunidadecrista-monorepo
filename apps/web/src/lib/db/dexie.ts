import Dexie, { type EntityTable } from 'dexie';
import type { GospelCard } from '../api/cards';
import type { Post } from '../api/posts';

export interface CachedCard extends GospelCard {
  cachedAt: number;
}

export interface CachedFeed {
  key: string;             // PK: `${filter}|${category}|${cardId}|${cursor}`
  posts: Post[];
  nextCursor: string | null;
  cachedAt: number;
}

export interface ReadState {
  slug: string;            // PK = gospel card slug
  read: boolean;
  understood: boolean;
  updatedAt: number;
}

const db = new Dexie('comunidade-crista') as Dexie & {
  cards: EntityTable<CachedCard, 'slug'>;
  feeds: EntityTable<CachedFeed, 'key'>;
  readState: EntityTable<ReadState, 'slug'>;
};

db.version(1).stores({
  cards: 'slug, orderIndex, cachedAt',
  feeds: 'key, cachedAt',
  readState: 'slug, updatedAt',
});

export { db };