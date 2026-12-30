import { setTimeout as delay } from "node:timers/promises";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb, type DbTransaction } from "../../src/db/client.js";
import {
  moderationLog,
  outbox,
  posts,
  reports,
  users,
} from "../../src/db/schema.js";
import { accountDeletionRepo } from "../../src/repositories/account-deletion.js";
import { lockAdminRoster } from "../../src/repositories/admin-roster.js";
import { reportsRepo } from "../../src/repositories/reports.js";
import { approvePost, rejectPost } from "../../src/services/admin.js";
import { demoteAdmin } from "../../src/services/admin-roles.js";
import { assertTestDatabase, TEST_DATABASE_URL } from "../environment.js";
import { closeTestDb, getTestDb, truncateAll } from "../helpers/db.js";
import { makePost, makeReport, makeUser } from "../helpers/factories.js";

beforeEach(async () => {
  await truncateAll();
});
afterAll(async () => {
  await closeTestDb();
});

type Connection = ReturnType<typeof createDb> & { pid: number };

// Cada operação usa um backend PostgreSQL distinto. Não usar atrasos para impor
// ordem: só avançamos quando o PostgreSQL confirma a dependência de bloqueio.
async function waitBlocked(
  observer: DbTransaction,
  waiter: number,
  blocker: number,
) {
  const deadline = performance.now() + 5_000;
  let last: number[] = [];
  do {
    const result = await observer.execute<{ blockers: number[] }>(
      sql`SELECT pg_blocking_pids(${waiter}::int) AS blockers`,
    );
    last = result.rows[0]?.blockers ?? [];
    if (last.includes(blocker)) return;
    await delay(20);
  } while (performance.now() < deadline);
  throw new Error(
    `PID ${waiter} não ficou bloqueado por ${blocker}; observado: ${last.join(",")}`,
  );
}

async function withConnections(
  run: (c: {
    holder: Connection;
    decision: Connection;
    change: Connection;
    track: <T>(promise: Promise<T>) => Promise<T>;
  }) => Promise<void>,
) {
  assertTestDatabase();
  const connections = ["holder", "decision", "change"].map((name) =>
    createDb(TEST_DATABASE_URL, {
      poolMax: 1,
      applicationName: `gate-admin-${name}`,
    }),
  );
  const pending: Promise<unknown>[] = [];
  function track<T>(promise: Promise<T>): Promise<T> {
    pending.push(promise);
    // Se o teste falhar antes do await final, evitar rejection não tratada.
    void promise.catch(() => undefined);
    return promise;
  }
  try {
    const [holder, decision, change] = await Promise.all(
      connections.map(async (c) => {
        await c.pool.query("SET statement_timeout = '12s'");
        await c.pool.query("SET lock_timeout = '10s'");
        const { rows } = await c.pool.query<{ pid: number }>(
          "SELECT pg_backend_pid() AS pid",
        );
        return { ...c, pid: rows[0]!.pid };
      }),
    );
    expect(new Set([holder!.pid, decision!.pid, change!.pid]).size).toBe(3);
    await run({ holder: holder!, decision: decision!, change: change!, track });
  } finally {
    // A transacção holder já terminou (commit/rollback) antes deste finally.
    // Drenar operações antes de fechar pools ou permitir o TRUNCATE seguinte.
    await Promise.allSettled(pending);
    await Promise.all(connections.map((c) => c.pool.end()));
  }
}

const forbidden = { ok: false, error: { code: "forbidden", status: 403 } };
type Change = "demote" | "deletion";
async function changeAccount(
  c: Connection,
  kind: Change,
  actor: { id: string; username: string },
) {
  if (kind === "demote") {
    const result = await demoteAdmin(c.db, actor.username);
    expect(result).toMatchObject({ ok: true, data: { outcome: "demoted" } });
  } else {
    const result = await accountDeletionRepo(c.db).request({
      userId: actor.id,
      postsMode: "delete",
    });
    expect(result.outcome).toBe("requested");
  }
}

async function fixture() {
  const db = await getTestDb();
  const actor = await makeUser({ role: "admin" });
  const reserve = await makeUser({ role: "admin" });
  const post = await makePost((await makeUser()).id, {
    status: "pending_review",
  });
  const report = await makeReport(post.id, (await makeUser()).id);
  return { db, actor, reserve, post, report };
}

async function assertEffects(
  f: Awaited<ReturnType<typeof fixture>>,
  approved: boolean,
  kind: Change,
) {
  const { db, actor, reserve, post, report } = f;
  const [p] = await db.select().from(posts).where(eq(posts.id, post.id));
  const [r] = await db.select().from(reports).where(eq(reports.id, report.id));
  const [u] = await db.select().from(users).where(eq(users.id, actor.id));
  const [other] = await db.select().from(users).where(eq(users.id, reserve.id));
  expect(p?.status).toBe(approved ? "published" : "pending_review");
  expect(p?.reportsCount).toBe(approved ? 0 : 1);
  expect(r?.status).toBe(approved ? "resolved_kept" : "open");
  expect(r?.resolvedBy).toBe(approved ? actor.id : null);
  expect(other).toMatchObject({
    role: "admin",
    deletedAt: null,
    deletionRequestedAt: null,
  });
  if (kind === "demote") expect(u?.role).toBe("user");
  else expect(u?.deletionRequestedAt).toBeInstanceOf(Date);
  const logs = await db
    .select()
    .from(moderationLog)
    .where(eq(moderationLog.postId, post.id));
  const events = await db
    .select()
    .from(outbox)
    .where(eq(outbox.aggregateId, post.id));
  expect(logs).toHaveLength(approved ? 1 : 0);
  expect(events).toHaveLength(approved ? 1 : 0);
  if (approved) {
    expect(logs[0]).toMatchObject({
      action: "approved",
      moderatorId: actor.id,
    });
    expect(events[0]?.eventType).toBe("post.approved");
  }
}

describe("Gate E11.6 complementar — bloqueios reais", () => {
  it.each(["demote", "deletion"] as const)(
    "alteração %s ganha primeiro; rejeição não produz efeitos",
    async (kind) => {
      const f = await fixture();
      await withConnections(async ({ holder, decision, change, track }) => {
        // O roster pausa a alteração *depois* do lock da conta. A rejeição tem
        // de aguardar essa conta; libertar o roster permite à alteração vencer.
        const operations = await holder.db.transaction(async (tx) => {
          await lockAdminRoster(tx);
          const changing = track(changeAccount(change, kind, f.actor));
          await waitBlocked(tx, change.pid, holder.pid);
          const deciding = track(
            rejectPost(decision.db, f.actor.id, f.post.id, {
              reason: "Motivo de teste válido",
            }),
          );
          await waitBlocked(tx, decision.pid, change.pid);
          return { changing, deciding };
        });
        await operations.changing;
        expect(await operations.deciding).toEqual(forbidden);
        await assertEffects(f, false, kind);
      });
    },
    35_000,
  );

  it.each(["demote", "deletion"] as const)(
    "decisão ganha primeiro; alteração %s aguarda a conta",
    async (kind) => {
      const f = await fixture();
      await withConnections(async ({ holder, decision, change, track }) => {
        // Pausar aprovação no lock do post, depois de adquirir o lock da conta.
        const operations = await holder.db.transaction(async (tx) => {
          await tx
            .select({ id: posts.id })
            .from(posts)
            .where(eq(posts.id, f.post.id))
            .for("update");
          const deciding = track(
            approvePost(decision.db, f.actor.id, f.post.id, {}),
          );
          await waitBlocked(tx, decision.pid, holder.pid);
          const changing = track(changeAccount(change, kind, f.actor));
          await waitBlocked(tx, change.pid, decision.pid);
          return { deciding, changing };
        });
        expect(await operations.deciding).toMatchObject({
          ok: true,
          data: { post: { status: "published" } },
        });
        await operations.changing;
        await assertEffects(f, true, kind);
      });
    },
    35_000,
  );

  it("denúncia pelo mesmo admin e decisão não formam ciclo através da FK do denunciante", async () => {
    const db = await getTestDb();
    const actor = await makeUser({
      role: "admin",
      createdAt: new Date(Date.now() - 8 * 86_400_000),
    });
    await makePost(actor.id, { status: "published" });
    const post = await makePost((await makeUser()).id, { status: "published" });
    // As duas primeiras denúncias elegíveis preparam o limiar real de três.
    for (let i = 0; i < 2; i++) {
      const reporter = await makeUser({
        createdAt: new Date(Date.now() - 8 * 86_400_000),
      });
      await makePost(reporter.id, { status: "published" });
      await makeReport(post.id, reporter.id, { category: "doctrine" });
    }
    await withConnections(async ({ holder, decision, track }) => {
      const operations = await holder.db.transaction(async (tx) => {
        // Mesmo lock que reportsRepo.file; simula a denúncia já a decorrer.
        await tx
          .select({ id: posts.id })
          .from(posts)
          .where(eq(posts.id, post.id))
          .for("no key update");
        const deciding = track(approvePost(decision.db, actor.id, post.id, {}));
        await waitBlocked(tx, decision.pid, holder.pid);
        // FK reporter_id requer KEY SHARE na conta. FOR UPDATE da decisão
        // criaria aqui um ciclo; NO KEY UPDATE permite concluir a denúncia.
        const filed = await reportsRepo(tx).file({
          postId: post.id,
          reporterId: actor.id,
          category: "doctrine",
        });
        expect(filed).toMatchObject({ outcome: "created", escalated: true });
        return { deciding };
      });
      expect(await operations.deciding).toMatchObject({
        ok: true,
        data: { post: { status: "published" } },
      });
      const resolved = await db
        .select()
        .from(reports)
        .where(eq(reports.postId, post.id));
      expect(resolved).toHaveLength(3);
      for (const report of resolved)
        expect(report).toMatchObject({
          status: "resolved_kept",
          resolvedBy: actor.id,
        });
      const [after] = await db
        .select()
        .from(posts)
        .where(eq(posts.id, post.id));
      expect(after?.reportsCount).toBe(0);
      expect(
        await db
          .select()
          .from(moderationLog)
          .where(eq(moderationLog.postId, post.id)),
      ).toHaveLength(1);
      expect(
        await db.select().from(outbox).where(eq(outbox.aggregateId, post.id)),
      ).toHaveLength(1);
    });
  }, 35_000);
});
