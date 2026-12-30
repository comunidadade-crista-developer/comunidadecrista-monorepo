import { readFile } from "node:fs/promises";
import { sql } from "drizzle-orm";
import { afterAll, expect, it } from "vitest";
import { closeTestDb, getTestDb } from "../helpers/db.js";

afterAll(async () => {
  await closeTestDb();
});

it("E12.A.1c: migration conserva hashes antigos e impede índices duplicados", async () => {
  const db = await getTestDb();
  const migration = await readFile(
    new URL("../../drizzle/0009_recovery_lookup.sql", import.meta.url),
    "utf8",
  );
  await db.transaction(async (tx) => {
    // Tabela TEMP exclusiva: nunca alterar dados persistentes para simular o upgrade.
    await tx.execute(
      sql`CREATE TEMP TABLE users (id integer PRIMARY KEY, recovery_code_hash text) ON COMMIT DROP`,
    );
    await tx.execute(
      sql`INSERT INTO users VALUES (1, 'hash-antigo-1'), (2, 'hash-antigo-2')`,
    );
    for (const statement of migration.split("--> statement-breakpoint")) {
      await tx.execute(sql.raw(statement));
    }
    const result = await tx.execute(
      sql`SELECT id, recovery_code_hash, recovery_lookup, recovery_lookup_blocked FROM users ORDER BY id`,
    );
    expect(result.rows).toEqual([
      {
        id: 1,
        recovery_code_hash: "hash-antigo-1",
        recovery_lookup: null,
        recovery_lookup_blocked: false,
      },
      {
        id: 2,
        recovery_code_hash: "hash-antigo-2",
        recovery_lookup: null,
        recovery_lookup_blocked: false,
      },
    ]);
    await tx.execute(
      sql`UPDATE users SET recovery_lookup = 'indice' WHERE id = 1`,
    );
    await tx.execute(sql`SAVEPOINT duplicate_lookup`);
    try {
      await expect(
        tx.execute(
          sql`UPDATE users SET recovery_lookup = 'indice' WHERE id = 2`,
        ),
      ).rejects.toThrow();
    } finally {
      await tx.execute(sql`ROLLBACK TO SAVEPOINT duplicate_lookup`);
      await tx.execute(sql`RELEASE SAVEPOINT duplicate_lookup`);
    }
    expect(
      (await tx.execute(sql`SELECT recovery_lookup FROM users WHERE id = 2`))
        .rows[0],
    ).toEqual({ recovery_lookup: null });
  });
});
