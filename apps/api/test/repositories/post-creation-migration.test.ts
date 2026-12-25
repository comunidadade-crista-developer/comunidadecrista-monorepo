import { readFile } from "node:fs/promises";
import { sql } from "drizzle-orm";
import { afterAll, expect, it } from "vitest";
import { closeTestDb, getTestDb } from "../helpers/db.js";

afterAll(async () => {
  await closeTestDb();
});

it("Gate E11.C: migração recupera apenas associações históricas inequívocas", async () => {
  const db = await getTestDb();
  const migration = await readFile(
    new URL("../../drizzle/0008_post_creation_identity.sql", import.meta.url),
    "utf8",
  );
  const author = crypto.randomUUID();
  const other = crypto.randomUUID();
  const valid = crypto.randomUUID();
  const ambiguous = crypto.randomUUID();
  const wrongOwner = crypto.randomUUID();
  const invalid = crypto.randomUUID();
  const missing = crypto.randomUUID();
  const key = crypto.randomUUID();
  const hash = "a".repeat(64);
  await db.transaction(async (tx) => {
    // Tabelas TEMP na ligação da transacção: não modificar as tabelas persistentes.
    await tx.execute(
      sql`CREATE TEMP TABLE posts (id uuid PRIMARY KEY, author_id uuid) ON COMMIT DROP`,
    );
    await tx.execute(
      sql`CREATE TEMP TABLE idempotency_keys (user_id uuid, key text, operation text, request_hash text, response jsonb, expires_at timestamptz, PRIMARY KEY (user_id, key)) ON COMMIT DROP`,
    );
    for (const id of [valid, ambiguous, wrongOwner, invalid, missing]) {
      await tx.execute(
        sql`INSERT INTO posts (id, author_id) VALUES (${id}::uuid, ${author}::uuid)`,
      );
    }
    const reserve = async (owner: string, id: string, k: string, h: string) => {
      await tx.execute(
        sql`INSERT INTO idempotency_keys VALUES (${owner}::uuid, ${k}, 'post.create', ${h}, ${JSON.stringify({ post: { id } })}::jsonb, now() - interval '1 day')`,
      );
    };
    await reserve(author, valid, key, hash);
    await reserve(author, ambiguous, crypto.randomUUID(), hash);
    await reserve(author, ambiguous, crypto.randomUUID(), hash);
    await reserve(other, wrongOwner, crypto.randomUUID(), hash);
    await reserve(author, invalid, crypto.randomUUID(), "invalid");
    await reserve(author, "not-a-uuid", crypto.randomUUID(), hash);
    for (const statement of migration.split("--> statement-breakpoint")) {
      await tx.execute(sql.raw(statement));
    }
    const result = await tx.execute<{
      id: string;
      creation_key: string | null;
      creation_request_hash: string | null;
    }>(sql`SELECT id, creation_key, creation_request_hash FROM posts`);
    expect(result.rows).toHaveLength(5);
    expect(result.rows.find((row) => row.id === valid)).toEqual({
      id: valid,
      creation_key: key,
      creation_request_hash: hash,
    });
    for (const row of result.rows.filter((row) => row.id !== valid)) {
      expect(row.creation_key).toBeNull();
      expect(row.creation_request_hash).toBeNull();
    }
    // A unicidade é por proprietário; não depender de UUIDs diferentes globalmente.
    await tx.execute(
      sql`INSERT INTO posts VALUES (${crypto.randomUUID()}::uuid, ${other}::uuid, ${key}, ${hash})`,
    );
    await tx.execute(sql`SAVEPOINT duplicate_creation`);
    try {
      await expect(
        tx.execute(
          sql`INSERT INTO posts VALUES (${crypto.randomUUID()}::uuid, ${author}::uuid, ${key}, ${hash})`,
        ),
      ).rejects.toThrow();
    } finally {
      await tx.execute(sql`ROLLBACK TO SAVEPOINT duplicate_creation`);
      await tx.execute(sql`RELEASE SAVEPOINT duplicate_creation`);
    }
  });
});
