/** Benchmark isolado: tabelas TEMP com os índices/colunas das migrações reais.
 * Não insere, apaga ou trunca dados persistentes. Executar após as migrações TEST.
 */
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import type { AdminReportGroupsQuery } from "@comunidade/shared";
import * as schema from "../src/db/schema.js";
import { adminRepo } from "../src/repositories/admin.js";
import { TEST_DATABASE_URL } from "../test/environment.js";

const scenarios = [
  { name: "small", posts: 100, skew: false },
  { name: "medium", posts: 1_000, skew: false },
  { name: "large", posts: 10_000, skew: false },
  { name: "large-skewed", posts: 10_000, skew: true },
] as const;
const statuses = [
  "all",
  "open",
  "resolved_kept",
  "resolved_removed",
  "withdrawn",
] as const;
const repetitions = 5;
type Statement = { query: string; params: unknown[] };
type Explain = {
  "Planning Time": number;
  "Execution Time": number;
  Plan: Record<string, unknown>;
};

function requireCondition(
  condition: unknown,
  message: string,
): asserts condition {
  if (!condition) throw new Error(message);
}

// Oráculo independente da consulta SQL: cardinalidade, estados e ordem da fixture.
function expectedGroups(
  scenario: (typeof scenarios)[number],
  status: (typeof statuses)[number],
) {
  const groups = Array.from({ length: scenario.posts }, (_, index) => {
    const p = index + 1;
    const total = scenario.skew ? (p === 1 ? 10009 : 9) : 10;
    const open = p % 5 === 0 ? 0 : 7;
    const withdrawn = p % 10 === 0 ? 1 : 0;
    // Os pares abertos são 2, 4 e 6; os restantes pares são mantidos.
    const kept = Math.floor(total / 2) - (open ? 3 : 0);
    const removed = total - open - withdrawn - kept;
    const matching = {
      all: total,
      open,
      resolved_kept: kept,
      resolved_removed: removed,
      withdrawn,
    }[status];
    return {
      p,
      total,
      open,
      matching,
      postId: `00000000-0000-4000-8000-${String(p).padStart(12, "0")}`,
    };
  });
  return groups
    .filter((group) => group.matching > 0)
    .sort((a, b) => Math.floor(a.p / 3) - Math.floor(b.p / 3) || b.p - a.p);
}

async function main() {
  requireCondition(
    !process.env.DATABASE_URL || process.env.DATABASE_URL === TEST_DATABASE_URL,
    "DATABASE_URL não corresponde ao ambiente TEST; benchmark recusado.",
  );
  // O URL efectivo é sempre o valor fixo TEST; sem dotenv ou fallback para DEV.
  const pool = new Pool({
    connectionString: TEST_DATABASE_URL,
    max: 1,
    connectionTimeoutMillis: 5_000,
    application_name: "benchmark-admin-report-groups",
  });
  try {
    const client = await pool.connect();
    try {
      const identity = await client.query<{
        db: string;
        role: string;
        version: string;
        work_mem: string;
        temp_buffers: string;
        shared_buffers: string;
      }>(
        `SELECT current_database() AS db, current_user AS role, version() AS version,
          current_setting('work_mem') AS work_mem, current_setting('temp_buffers') AS temp_buffers,
          current_setting('shared_buffers') AS shared_buffers`,
      );
      const environment = identity.rows[0]!;
      requireCondition(
        environment.db === "comunidade_test" &&
          environment.role === "comunidade",
        "Identidade PostgreSQL inesperada; benchmark recusado.",
      );
      let captured: Statement[] = [];
      const db = drizzle(client, {
        schema,
        logger: {
          logQuery(query, params) {
            captured.push({ query, params });
          },
        },
      });
      const output: unknown[] = [];
      for (const scenario of scenarios) {
        await db.transaction(async (tx) => {
          await client.query("SET LOCAL statement_timeout = '60s'");
          await client.query("SET LOCAL lock_timeout = '5s'");
          await client.query("SET LOCAL search_path = pg_temp, public");
          // LIKE INCLUDING ALL copia índices, defaults, checks e colunas geradas;
          // não copia FKs. Só o catálogo das tabelas persistentes é consultado.
          await client.query(
            "CREATE TEMP TABLE posts (LIKE public.posts INCLUDING ALL) ON COMMIT DROP",
          );
          await client.query(
            "CREATE TEMP TABLE reports (LIKE public.reports INCLUDING ALL) ON COMMIT DROP",
          );
          const shadow = await client.query<{ safe: boolean }>(`SELECT
            to_regclass('posts') = to_regclass('pg_temp.posts') AND
            to_regclass('reports') = to_regclass('pg_temp.reports') AS safe`);
          requireCondition(
            shadow.rows[0]?.safe,
            "As tabelas temporárias não estão a sombrear as reais.",
          );
          await client.query(
            `INSERT INTO pg_temp.posts (id, category, title, content, status, created_at)
            SELECT ('00000000-0000-4000-8000-' || lpad(p::text, 12, '0'))::uuid, 'entendimento', 'Publicação sintética ' || p,
              repeat('Conteúdo sintético de benchmark. ', 16), 'published',
              timestamptz '2026-01-01 00:00:00+00' - (p / 3) * interval '1 second'
            FROM generate_series(1, $1::int) AS p`,
            [scenario.posts],
          );
          await client.query(
            `INSERT INTO pg_temp.reports (id, post_id, reporter_id, category, status, reason)
            SELECT ('10000000-0000-4000-8000-' || lpad((p::bigint * 100000 + j)::text, 12, '0'))::uuid, ('00000000-0000-4000-8000-' || lpad(p::text, 12, '0'))::uuid,
              ('20000000-0000-4000-8000-' || lpad(j::text, 12, '0'))::uuid,
              (ARRAY['spam','off_topic','offensive','doctrine','other']::report_category[])[1 + (j % 5)],
              (CASE WHEN p % 10 = 0 AND j = 9 THEN 'withdrawn'
                WHEN p % 5 <> 0 AND j <= 7 THEN 'open'
                WHEN j % 2 = 0 THEN 'resolved_kept' ELSE 'resolved_removed' END)::report_status,
              'Motivo sintético'
            FROM generate_series(1, $1::int) AS p
            CROSS JOIN LATERAL generate_series(1,
              CASE WHEN $2::boolean AND p = 1 THEN 10009 WHEN $2::boolean THEN 9 ELSE 10 END) AS j`,
            [scenario.posts, scenario.skew],
          );
          await client.query("ANALYZE pg_temp.posts");
          await client.query("ANALYZE pg_temp.reports");
          const counts = await client.query<{
            posts: number;
            reports: number;
          }>(`SELECT
            (SELECT count(*)::int FROM pg_temp.posts) AS posts,
            (SELECT count(*)::int FROM pg_temp.reports) AS reports`);
          requireCondition(
            counts.rows[0]?.posts === scenario.posts &&
              counts.rows[0]?.reports === scenario.posts * 10,
            "Cardinalidade inesperada.",
          );
          const repo = adminRepo(tx);
          for (const status of statuses) {
            let cursor: string | undefined;
            const seen = new Set<string>();
            const expected = expectedGroups(scenario, status);
            for (const page of [1, 2]) {
              const args: AdminReportGroupsQuery = {
                status,
                limit: 20,
                cursor,
              };
              captured = [];
              // Executar a consulta REAL, capturar SQL e parâmetros pelo logger do Drizzle.
              // Esta execução é também o aquecimento; não é uma amostra EXPLAIN.
              const result = await repo.listReportGroupsPage(args);
              const statement = captured[0];
              requireCondition(
                captured.length === 1 &&
                  statement &&
                  /^select\b/i.test(statement.query) &&
                  /group by/i.test(statement.query),
                "Não foi capturada exactamente a consulta agregada esperada.",
              );
              const expectedPage = expected.slice((page - 1) * 20, page * 20);
              requireCondition(
                result.items.length === expectedPage.length &&
                  result.items.length > 0,
                `Tamanho inválido: ${scenario.name}/${status}/${page}`,
              );
              for (const [index, row] of result.items.entries()) {
                const expectedRow = expectedPage[index]!;
                requireCondition(
                  row.postId === expectedRow.postId &&
                    row.total === expectedRow.total &&
                    row.open === expectedRow.open &&
                    row.matching === expectedRow.matching,
                  "Agregação ou ordenação divergente da fixture.",
                );
                requireCondition(
                  row.total > 0 &&
                    row.matching > 0 &&
                    row.open <= row.total &&
                    row.matching <= row.total,
                  "Contagem inválida.",
                );
                requireCondition(
                  row.spam +
                    row.off_topic +
                    row.offensive +
                    row.doctrine +
                    row.other ===
                    row.open,
                  "Categorias abertas inconsistentes.",
                );
                requireCondition(
                  !seen.has(row.postId),
                  "Grupo repetido entre páginas.",
                );
                seen.add(row.postId);
              }
              const plans: Explain[] = [];
              for (let repeat = 0; repeat < repetitions; repeat++) {
                const explained = await client.query<{
                  "QUERY PLAN": Explain[];
                }>(
                  `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${statement.query}`,
                  statement.params,
                );
                const plan = explained.rows[0]?.["QUERY PLAN"]?.[0];
                requireCondition(
                  plan && Number.isFinite(plan["Execution Time"]),
                  "EXPLAIN sem tempo de execução.",
                );
                plans.push(plan);
              }
              const times = plans
                .map((p) => p["Execution Time"])
                .sort((a, b) => a - b);
              output.push({
                scenario: scenario.name,
                ...counts.rows[0],
                status,
                page,
                rows: result.items.length,
                executionMs: {
                  min: times[0],
                  median: times[Math.floor(times.length / 2)],
                  max: times.at(-1),
                },
                planningMs: plans.map((p) => p["Planning Time"]),
                statement,
                plans,
              });
              cursor = result.nextCursor ?? undefined;
              requireCondition(
                Boolean(cursor) === expected.length > page * 20,
                "Cursor incompatível com cardinalidade do filtro.",
              );
              // Algumas combinações pequenas têm menos de 20 grupos (withdrawn).
              // Não fabricar uma segunda página: a ausência de cursor é resultado válido.
              if (!cursor) break;
            }
          }
        });
      }
      console.log(
        JSON.stringify(
          {
            measuredAt: new Date().toISOString(),
            environment,
            repetitions,
            notes:
              "TEMP; local buffers, sem FKs copiadas, sem concorrência, sem HTTP; aquecimento prévio. Distribuição sintética.",
            results: output,
          },
          null,
          2,
        ),
      );
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
