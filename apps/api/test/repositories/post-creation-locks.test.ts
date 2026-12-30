import { setTimeout as delay } from "node:timers/promises";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, expect, it } from "vitest";
import { createDb, type DbTransaction } from "../../src/db/client.js";
import { outbox, posts, users } from "../../src/db/schema.js";
import { createPostService } from "../../src/services/posts.js";
import { assertTestDatabase, TEST_DATABASE_URL } from "../environment.js";
import { closeTestDb, getTestDb, truncateAll } from "../helpers/db.js";
import { makeUser } from "../helpers/factories.js";

beforeEach(async () => {
  await truncateAll();
});
afterAll(async () => {
  await closeTestDb();
});

async function waitBlocked(
  observer: DbTransaction,
  waiter: number,
  blockers: number[],
) {
  const deadline = performance.now() + 5_000;
  do {
    const result = await observer.execute<{ blockers: number[] }>(
      sql`SELECT pg_blocking_pids(${waiter}::int) AS blockers`,
    );
    if (result.rows[0]?.blockers.some((pid) => blockers.includes(pid))) return;
    await delay(20);
  } while (performance.now() < deadline);
  throw new Error(`PID ${waiter} não ficou bloqueado pela transacção esperada`);
}

it("Gate E11.C: duas criações enfileiradas no lock real da conta produzem um post e um evento", async () => {
  assertTestDatabase();
  const db = await getTestDb();
  const user = await makeUser();
  const key = crypto.randomUUID();
  const input = {
    category: "entendimento" as const,
    title: "Partilha",
    content: "Criação concorrente.",
  };
  const connections = ["holder", "a", "b"].map((name) =>
    createDb(TEST_DATABASE_URL, {
      poolMax: 1,
      applicationName: `gate-creation-${name}`,
    }),
  );
  const pending: ReturnType<typeof createPostService>[] = [];
  try {
    const [holder, a, b] = await Promise.all(
      connections.map(async (c) => {
        await c.pool.query("SET statement_timeout = '12s'");
        await c.pool.query("SET lock_timeout = '10s'");
        const { rows } = await c.pool.query<{ pid: number }>(
          "SELECT pg_backend_pid() AS pid",
        );
        return { ...c, pid: rows[0]!.pid };
      }),
    );
    expect(new Set([holder!.pid, a!.pid, b!.pid]).size).toBe(3);
    await holder!.db.transaction(async (tx) => {
      await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, user.id))
        .for("no key update");
      const first = createPostService({ db: a!.db }, user.id, input, key);
      pending.push(first);
      void first.catch(() => undefined);
      await waitBlocked(tx, a!.pid, [holder!.pid]);
      const second = createPostService({ db: b!.db }, user.id, input, key);
      pending.push(second);
      void second.catch(() => undefined);
      await waitBlocked(tx, b!.pid, [holder!.pid, a!.pid]);
    });
    const results = await Promise.all(pending);
    const rows = await db
      .select()
      .from(posts)
      .where(eq(posts.authorId, user.id));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.creationKey).toBe(key);
    expect(results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ok: true,
          data: expect.objectContaining({
            replayed: false,
            post: expect.objectContaining({ id: rows[0]?.id }),
          }),
        }),
        expect.objectContaining({
          ok: true,
          data: expect.objectContaining({
            replayed: true,
            post: expect.objectContaining({ id: rows[0]?.id }),
          }),
        }),
      ]),
    );
    expect(
      await db
        .select()
        .from(outbox)
        .where(eq(outbox.eventType, "post.created")),
    ).toHaveLength(1);
  } finally {
    await Promise.allSettled(pending);
    await Promise.all(connections.map((c) => c.pool.end()));
  }
}, 35_000);
