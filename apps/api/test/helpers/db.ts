import { sql } from "drizzle-orm";
import type { Pool } from "pg";
import { createDb, type Database } from "../../src/db/client.js";
import { runMigrations } from "../../src/db/migrate.js";
import { assertTestDatabase, TEST_DATABASE_URL } from "../environment.js";

type Instance = { db: Database; pool: Pool };
let instance: Instance | null = null;

export async function getTestDb(): Promise<Database> {
  assertTestDatabase();
  if (!instance) {
    await runMigrations(TEST_DATABASE_URL);
    instance = createDb(TEST_DATABASE_URL);
  }
  return instance.db;
}

export async function truncateAll(): Promise<void> {
  const db = await getTestDb();
  await db.execute(sql`
    TRUNCATE TABLE
      refresh_tokens, post_likes, reports, moderation_log, outbox, idempotency_keys,
      posts, users, gospel_cards, pending_password_resets, used_recovery_sessions
    RESTART IDENTITY CASCADE
  `);
}

export async function closeTestDb(): Promise<void> {
  if (instance) {
    await instance.pool.end();
    instance = null;
  }
}
