import { readFile } from "node:fs/promises";
import { sql } from "drizzle-orm";
import { afterAll, expect, it } from "vitest";
import { closeTestDb, getTestDb } from "../helpers/db.js";

afterAll(async () => {
  await closeTestDb();
});

it("E12.A.3b: migration conserva contas activas e invalida gerações de contas pendentes", async () => {
  const migration = await readFile(
    new URL("../../drizzle/0010_account_access_epoch.sql", import.meta.url),
    "utf8",
  );
  await (
    await getTestDb()
  ).transaction(async (tx) => {
    await tx.execute(
      sql`CREATE TEMP TABLE users (id integer PRIMARY KEY, password_hash text, deletion_requested_at timestamptz) ON COMMIT DROP`,
    );
    await tx.execute(
      sql`INSERT INTO users VALUES (1, 'hash-a', NULL), (2, 'hash-b', now()), (3, 'hash-c', now())`,
    );
    for (const statement of migration.split("--> statement-breakpoint"))
      await tx.execute(sql.raw(statement));
    const result = await tx.execute<{
      id: number;
      password_hash: string;
      access_epoch: string | null;
    }>(sql`SELECT id, password_hash, access_epoch FROM users ORDER BY id`);
    expect(result.rows).toEqual([
      { id: 1, password_hash: "hash-a", access_epoch: null },
      {
        id: 2,
        password_hash: "hash-b",
        access_epoch: expect.stringMatching(/^[a-f0-9-]{36}$/),
      },
      {
        id: 3,
        password_hash: "hash-c",
        access_epoch: expect.stringMatching(/^[a-f0-9-]{36}$/),
      },
    ]);
    expect(result.rows[1]?.access_epoch).not.toBe(result.rows[2]?.access_epoch);
  });
});
