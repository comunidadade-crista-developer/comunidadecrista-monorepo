import { setTimeout as delay } from "node:timers/promises";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb, type DbTransaction } from "../../src/db/client.js";
import { refreshTokens } from "../../src/db/schema.js";
import { refreshTokensRepo } from "../../src/repositories/users.js";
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
  blocker: number,
) {
  const deadline = performance.now() + 5_000;
  do {
    const result = await observer.execute<{ blockers: number[] }>(
      sql`SELECT pg_blocking_pids(${waiter}::int) AS blockers`,
    );
    if (result.rows[0]?.blockers.includes(blocker)) return;
    await delay(20);
  } while (performance.now() < deadline);
  throw new Error(`PID ${waiter} não ficou bloqueado por ${blocker}`);
}

describe("Gate E11.B — logout e rotação concorrentes", () => {
  for (const first of ["rotate", "logout"] as const) {
    it(`${first} ganha primeiro; nenhuma credencial da família sobrevive`, async () => {
      assertTestDatabase();
      const repo = refreshTokensRepo(await getTestDb());
      const user = await makeUser();
      const expiresAt = new Date(Date.now() + 60_000);
      await repo.create({
        userId: user.id,
        tokenHash: "old",
        familyId: crypto.randomUUID(),
        expiresAt,
      });
      await repo.create({
        userId: user.id,
        tokenHash: "independent",
        familyId: crypto.randomUUID(),
        expiresAt,
      });
      const connections = ["holder", "first", "second"].map((name) =>
        createDb(TEST_DATABASE_URL, {
          poolMax: 1,
          applicationName: `gate-session-${name}`,
        }),
      );
      const pending: Promise<unknown>[] = [];
      function track<T>(promise: Promise<T>): Promise<T> {
        pending.push(promise);
        void promise.catch(() => undefined);
        return promise;
      }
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
        const firstRepo = refreshTokensRepo(a!.db);
        const secondRepo = refreshTokensRepo(b!.db);
        const operations: {
          rotation?: ReturnType<typeof repo.rotate>;
          logout?: Promise<void>;
        } = {};
        await holder!.db.transaction(async (tx) => {
          // A primeira operação adquire a conta, mas espera pelo token.
          await tx
            .select({ id: refreshTokens.id })
            .from(refreshTokens)
            .where(eq(refreshTokens.tokenHash, "old"))
            .for("update");
          if (first === "rotate")
            operations.rotation = track(
              firstRepo.rotate("old", "child", expiresAt, 10_000),
            );
          else operations.logout = track(firstRepo.logoutByHash("old"));
          await waitBlocked(tx, a!.pid, holder!.pid);
          if (first === "rotate")
            operations.logout = track(secondRepo.logoutByHash("old"));
          else
            operations.rotation = track(
              secondRepo.rotate("old", "child", expiresAt, 10_000),
            );
          await waitBlocked(tx, b!.pid, a!.pid);
        });
        const [rotation] = await Promise.all([
          operations.rotation!,
          operations.logout!,
        ]);
        expect(rotation.status).toBe(
          first === "rotate" ? "ok" : "reuse_detected",
        );
        expect(await repo.findActiveByHash("old")).toBeNull();
        expect(await repo.findActiveByHash("child")).toBeNull();
        expect(await repo.findActiveByHash("independent")).not.toBeNull();
      } finally {
        await Promise.allSettled(pending);
        await Promise.all(connections.map((c) => c.pool.end()));
      }
    }, 35_000);
  }
});
