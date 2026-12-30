import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { uuidv7 } from "uuidv7";

const citext = customType<{ data: string }>({
  dataType() {
    return "citext";
  },
});

const id = () =>
  uuid("id")
    .primaryKey()
    .notNull()
    .$defaultFn(() => uuidv7());

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).defaultNow().notNull();

const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date());

export const roleEnum = pgEnum("role", ["user", "admin"]);
export const postStatusEnum = pgEnum("post_status", [
  "published",
  "pending_review",
  "hidden",
  "rejected",
]);
// O que fazer às partilhas quando a conta é apagada (escolha do utilizador).
export const deletionPostsModeEnum = pgEnum("deletion_posts_mode", [
  "anonymize",
  "delete",
]);
export const postCategoryEnum = pgEnum("post_category", [
  "entendimento",
  "ensinamento",
  "letra_cancao",
]);
export const reportStatusEnum = pgEnum("report_status", [
  "open",
  "resolved_kept",
  "resolved_removed",
  // O próprio autor da denúncia retirou-a. A linha fica (evidência), mas já não conta.
  "withdrawn",
]);
// Categoria escolhida por quem denuncia; a gravidade deriva dela (coluna gerada).
export const reportCategoryEnum = pgEnum("report_category", [
  "spam",
  "off_topic",
  "offensive",
  "doctrine",
  "other",
]);
export const reportSeverityEnum = pgEnum("report_severity", [
  "basic",
  "medium",
  "high",
]);
export const moderationActionEnum = pgEnum("moderation_action", [
  "approved",
  "rejected",
  "admin.promoted",
  "admin.demoted",
]);
export const outboxStatusEnum = pgEnum("outbox_status", [
  "pending",
  "processing",
  "done",
  "failed",
]);

export const users = pgTable(
  "users",
  {
    id: id(),
    username: citext("username").notNull(),
    passwordHash: text("password_hash").notNull(),
    recoveryCodeHash: text("recovery_code_hash"),
    recoveryLookup: text("recovery_lookup"),
    recoveryLookupBlocked: boolean("recovery_lookup_blocked")
      .notNull()
      .default(false),
    securityQ1Hash: text("security_q1_hash").notNull(),
    securityQ2Hash: text("security_q2_hash").notNull(),
    securityQ3Hash: text("security_q3_hash").notNull(),
    avatarSeed: text("avatar_seed").notNull(),
    role: roleEnum("role").notNull().default("user"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    deletionRequestedAt: timestamp("deletion_requested_at", {
      withTimezone: true,
    }),
    deletionPostsMode: deletionPostsModeEnum("deletion_posts_mode"),
    // Muda em cada pedido de apagamento e sobrevive à reactivação.
    accessEpoch: uuid("access_epoch"),
  },
  (t) => [
    uniqueIndex("users_username_unique").on(t.username),
    uniqueIndex("users_recovery_lookup_unique").on(t.recoveryLookup),
    index("users_role_idx").on(t.role),
    index("users_deletion_requested_idx").on(t.deletionRequestedAt),
  ],
);

export const refreshTokens = pgTable(
  "refresh_tokens",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    familyId: uuid("family_id").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    // Preenchido só quando o token foi substituído por rotação (não em logout nem em revogação
    // em massa): é o que permite tolerar o reenvio do token antigo durante poucos segundos.
    rotatedAt: timestamp("rotated_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("refresh_tokens_token_hash_unique").on(t.tokenHash),
    index("refresh_tokens_user_id_idx").on(t.userId),
    index("refresh_tokens_family_idx").on(t.familyId),
    index("refresh_tokens_expires_idx").on(t.expiresAt),
  ],
);

// Pedido de nova palavra-passe feito via perguntas de segurança. Só produz efeito depois de
// `effective_at` e é cancelado se o dono entrar com a palavra-passe actual.
export const pendingPasswordResets = pgTable(
  "pending_password_resets",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    passwordHash: text("password_hash").notNull(),
    requestedAt: timestamp("requested_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    effectiveAt: timestamp("effective_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("pending_password_resets_effective_idx").on(t.effectiveAt)],
);

// jti das sessões de recuperação já usadas (uso único). Linhas expiradas são purgadas.
export const usedRecoverySessions = pgTable(
  "used_recovery_sessions",
  {
    jti: text("jti").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("used_recovery_sessions_expires_idx").on(t.expiresAt)],
);

export const gospelCards = pgTable(
  "gospel_cards",
  {
    id: id(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    gospelReference: text("gospel_reference").notNull(),
    summary: text("summary").notNull(),
    otReferences: jsonb("ot_references")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    ntReferences: jsonb("nt_references")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    orderIndex: integer("order_index").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("gospel_cards_slug_unique").on(t.slug),
    index("gospel_cards_order_idx").on(t.orderIndex),
  ],
);

export const posts = pgTable(
  "posts",
  {
    id: id(),
    authorId: uuid("author_id").references(() => users.id, {
      onDelete: "set null",
    }),
    gospelCardId: uuid("gospel_card_id").references(() => gospelCards.id, {
      onDelete: "set null",
    }),
    creationKey: text("creation_key"),
    creationRequestHash: text("creation_request_hash"),
    category: postCategoryEnum("category").notNull(),
    title: text("title").notNull(),
    content: text("content").notNull(),
    status: postStatusEnum("status").notNull().default("published"),
    likesCount: integer("likes_count").notNull().default(0),
    reportsCount: integer("reports_count").notNull().default(0),
    authorHidden: boolean("author_hidden").notNull().default(false),
    suspendedStatus: postStatusEnum("suspended_status"),
    reviewFlags: text("review_flags").array(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: createdAt(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (t) => [
    index("posts_status_created_idx").on(t.status, t.createdAt),
    index("posts_card_status_idx").on(t.gospelCardId, t.status),
    index("posts_author_created_idx").on(t.authorId, t.createdAt),
    uniqueIndex("posts_author_creation_key_unique").on(
      t.authorId,
      t.creationKey,
    ),
    index("posts_category_status_idx").on(t.category, t.status),
    // «Mais amados». Colunas ascendentes de propósito: o Postgres percorre o índice
    // ao contrário para servir ORDER BY ... DESC em todas as três.
    index("posts_top_idx")
      .on(t.likesCount, t.createdAt, t.id)
      .where(sql`${t.status} = 'published' AND ${t.deletedAt} IS NULL`),
  ],
);

export const postLikes = pgTable(
  "post_likes",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.postId, t.userId] }),
    index("post_likes_user_id_idx").on(t.userId),
  ],
);

export const reports = pgTable(
  "reports",
  {
    id: id(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    reporterId: uuid("reporter_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reason: text("reason"),
    category: reportCategoryEnum("category").notNull(),
    severity: reportSeverityEnum("severity")
      .notNull()
      .generatedAlwaysAs(
        sql`CASE "category" WHEN 'offensive' THEN 'medium'::"report_severity" WHEN 'doctrine' THEN 'high'::"report_severity" ELSE 'basic'::"report_severity" END`,
      ),
    status: reportStatusEnum("status").notNull().default("open"),
    createdAt: createdAt(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
    resolvedBy: uuid("resolved_by").references(() => users.id, {
      onDelete: "set null",
    }),
  },
  (t) => [
    uniqueIndex("reports_post_reporter_unique").on(t.postId, t.reporterId),
    index("reports_post_status_idx").on(t.postId, t.status),
    index("reports_reporter_status_idx").on(t.reporterId, t.status),
    index("reports_status_created_idx").on(t.status, t.createdAt, t.id),
    index("reports_post_category_status_idx").on(
      t.postId,
      t.category,
      t.status,
    ),
    check(
      "reports_other_requires_reason",
      sql`${t.category} <> 'other' OR (${t.reason} IS NOT NULL AND btrim(${t.reason}) <> '')`,
    ),
  ],
);

export const moderationLog = pgTable(
  "moderation_log",
  {
    id: id(),
    postId: uuid("post_id").references(() => posts.id, {
      onDelete: "set null",
    }),
    moderatorId: uuid("moderator_id").references(() => users.id, {
      onDelete: "set null",
    }),
    action: moderationActionEnum("action").notNull(),
    reason: text("reason"),
    // Só nas acções sobre contas (`admin.promoted` / `admin.demoted`).
    targetUserId: uuid("target_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: createdAt(),
  },
  (t) => [
    index("moderation_log_post_created_idx").on(t.postId, t.createdAt),
    index("moderation_log_created_idx").on(t.createdAt, t.id),
  ],
);

export const outbox = pgTable(
  "outbox",
  {
    id: id(),
    aggregateType: text("aggregate_type").notNull(),
    aggregateId: uuid("aggregate_id").notNull(),
    eventType: text("event_type").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    status: outboxStatusEnum("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: createdAt(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
  },
  (t) => [
    index("outbox_status_next_attempt_idx").on(t.status, t.nextAttemptAt),
  ],
);

export const idempotencyKeys = pgTable(
  "idempotency_keys",
  {
    key: text("key").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    operation: text("operation").notNull(),
    requestHash: text("request_hash"),
    response: jsonb("response").$type<Record<string, unknown>>().notNull(),
    createdAt: createdAt(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.key] }),
    index("idempotency_keys_expires_idx").on(t.expiresAt),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type RefreshToken = typeof refreshTokens.$inferSelect;
export type NewRefreshToken = typeof refreshTokens.$inferInsert;
export type GospelCard = typeof gospelCards.$inferSelect;
export type NewGospelCard = typeof gospelCards.$inferInsert;
export type Post = typeof posts.$inferSelect;
export type NewPost = typeof posts.$inferInsert;
export type PostLike = typeof postLikes.$inferSelect;
export type Report = typeof reports.$inferSelect;
export type NewReport = typeof reports.$inferInsert;
export type ModerationLogEntry = typeof moderationLog.$inferSelect;
export type OutboxEvent = typeof outbox.$inferSelect;
export type NewOutboxEvent = typeof outbox.$inferInsert;
export type IdempotencyKey = typeof idempotencyKeys.$inferSelect;
export type PendingPasswordReset = typeof pendingPasswordResets.$inferSelect;
