import Dexie, { type EntityTable, type Table } from "dexie";
import type { GospelCard } from "../api/cards";
import type { OwnReportsQuery, OwnReportsResponse } from "@comunidade/shared";
import type { Post } from "../api/posts";

export interface CachedCard extends GospelCard {
  cachedAt: number;
}

export interface CachedFeed {
  key: string;
  posts: Post[];
  nextCursor: string | null;
  total?: number;
  cachedAt: number;
}

export interface ReadState {
  slug: string;
  read: boolean;
  understood: boolean;
  updatedAt: number;
}

export interface StudyProgress extends ReadState {
  ownerId: string;
  confirmedUnderstanding?: boolean;
  understandingInReview?: boolean;
}

export type OutboxOpType =
  | "post.create"
  | "post.delete"
  | "post.like"
  | "post.unlike"
  | "post.report"
  | "post.unreport";

export type OutboxStatus =
  "pending" | "syncing" | "synced" | "failed" | "rejected";

export interface OutboxOp {
  id: string;
  /** null: operação legada sem proprietário verificável. */
  ownerId: string | null;
  idempotencyKey: string;
  type: OutboxOpType;
  payload: Record<string, unknown>;
  /** Para post.create: post optimista mostrado enquanto pendente. */
  localPost?: Post;
  status: OutboxStatus;
  attempts: number;
  nextAttemptAt: number;
  lastError?: { code: string; message?: string };
  createdAt: number;
  updatedAt: number;
}

export interface CachedReportPage {
  key: string;
  ownerId: string;
  filter: OwnReportsQuery["filter"];
  page: OwnReportsResponse;
}

const db = new Dexie("comunidade-crista") as Dexie & {
  reportPages: EntityTable<CachedReportPage, "key">;
  cards: EntityTable<CachedCard, "slug">;
  feeds: EntityTable<CachedFeed, "key">;
  readState: EntityTable<ReadState, "slug">;
  outbox: EntityTable<OutboxOp, "id">;
  studyProgress: Table<StudyProgress, [string, string]>;
};

db.version(1).stores({
  cards: "slug, orderIndex, cachedAt",
  feeds: "key, cachedAt",
  readState: "slug, updatedAt",
});

db.version(2).stores({
  cards: "slug, orderIndex, cachedAt",
  feeds: "key, cachedAt",
  readState: "slug, updatedAt",
  outbox: "id, status, nextAttemptAt, createdAt",
});

db.version(3).stores({
  cards: "slug, orderIndex, cachedAt",
  feeds: "key, cachedAt",
  readState: "slug, updatedAt",
  outbox: "id, status, type, nextAttemptAt, createdAt",
});

// Operações antigas não têm prova de propriedade. Preservá-las, sem reenviar.
db.version(4)
  .stores({
    cards: "slug, orderIndex, cachedAt",
    feeds: "key, cachedAt",
    readState: "slug, updatedAt",
    outbox: "id, ownerId, status, type, nextAttemptAt, createdAt",
  })
  .upgrade((tx) => tx.table("outbox").toCollection().modify({ ownerId: null }));

// Feeds legados têm dados personalizados sem proprietário verificável.
// São cache descartável; nunca eliminar a outbox ou o progresso nesta migração.
db.version(5)
  .stores({
    cards: "slug, orderIndex, cachedAt",
    feeds: "key, cachedAt",
    readState: "slug, updatedAt",
    outbox: "id, ownerId, status, type, nextAttemptAt, createdAt",
  })
  .upgrade((tx) => tx.table("feeds").clear());

// Progresso legado fica preservado, sem atribuição automática a uma conta.
db.version(6).stores({
  studyProgress: "[ownerId+slug], ownerId, updatedAt",
});

// Histórico privado: nova tabela, sem modificar dados existentes.
db.version(7).stores({ reportPages: "key, ownerId" });

export { db };
