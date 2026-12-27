import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Redis } from "ioredis";
import { E2E_REDIS_URL } from "./environment";

function runFixtureSql(owner: string, author: string, sql: string): string {
  if (
    !/^e2e[0-9]+$/.test(owner) ||
    !/^e2e[0-9]+$/.test(author) ||
    owner === author
  )
    throw new Error("Fixture recusada: contas E2E distintas obrigatórias.");
  const compose = fileURLToPath(
    new URL("../../../docker-compose.test.yml", import.meta.url),
  );
  return execFileSync(
    "docker",
    [
      "compose",
      "-f",
      compose,
      "-p",
      "comunidade-test",
      "exec",
      "-T",
      "postgres-e2e",
      "psql",
      "-X",
      "-qAt",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "comunidade_e2e",
      "-d",
      "comunidade_e2e",
      "-v",
      `owner=${owner}`,
      "-v",
      `author=${author}`,
      "-f",
      "-",
    ],
    {
      encoding: "utf8",
      timeout: 30_000,
      input: `BEGIN;
SELECT (current_database() = 'comunidade_e2e' AND current_user = 'comunidade_e2e'
  AND (SELECT count(*) FROM users WHERE username IN (:'owner', :'author')) = 2) AS allowed \\gset
\\if :allowed
${sql}
COMMIT;
\\else
ROLLBACK;
\\endif`,
    },
  ).trim();
}

async function invalidateFixtureFeed() {
  // Mesma chave de versão da feed-cache, exclusivamente no Redis E2E.
  const redis = new Redis(E2E_REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 2,
    connectTimeout: 3000,
  });
  try {
    await redis.connect();
    await redis.incr("cc:v1:feed:version");
  } finally {
    redis.disconnect();
  }
}

/** Volume sintético, exclusivamente em E2E. Não testa criação/moderação. */
export async function seedProfileHistory(owner: string, author: string) {
  const result = runFixtureSql(
    owner,
    author,
    `
WITH own AS (
  INSERT INTO posts (id, author_id, category, title, content, status, published_at, created_at)
  SELECT gen_random_uuid(), u.id, 'entendimento', 'Histórico próprio ' || n,
    CASE WHEN n = 4 THEN repeat('reflexao', 50) ELSE 'Reflexão de teste do histórico privado.' END,
    (CASE n WHEN 1 THEN 'published' WHEN 2 THEN 'pending_review'
      WHEN 3 THEN 'rejected' ELSE 'hidden' END)::post_status,
    CASE WHEN n = 1 THEN now() - interval '2 years' ELSE NULL END,
    now() - interval '2 years' - n * interval '1 second'
  FROM users u CROSS JOIN generate_series(1, 100) n WHERE u.username = :'owner'
  RETURNING id
), other_posts AS (
  INSERT INTO posts (id, author_id, category, title, content, status, reports_count, created_at)
  SELECT gen_random_uuid(), u.id, 'entendimento', 'Histórico denunciado ' || n,
    'Partilha de teste de outro irmão.', 'hidden', 1, now() - interval '2 years'
  FROM users u CROSS JOIN generate_series(1, 50) n WHERE u.username = :'author'
  RETURNING id
), own_reports AS (
  INSERT INTO reports (id, post_id, reporter_id, category, reason)
  SELECT gen_random_uuid(), p.id, u.id, 'other', 'Motivo privado ' || p.id
  FROM other_posts p CROSS JOIN users u WHERE u.username = :'owner'
  RETURNING id
)
SELECT (SELECT count(*) FROM own) || ':' || (SELECT count(*) FROM own_reports);`,
  );
  if (result !== "100:50")
    throw new Error("Fixture do histórico não foi criada integralmente.");
  await invalidateFixtureFeed();
}

/** Remover apenas os registos sintéticos das duas contas desta execução. */
export async function removeProfileHistory(owner: string, author: string) {
  const result = runFixtureSql(
    owner,
    author,
    `
WITH removed AS (
  DELETE FROM posts p USING users u WHERE p.author_id = u.id AND (
    (u.username = :'owner' AND p.title ~ '^Histórico próprio [0-9]+$') OR
    (u.username = :'author' AND p.title ~ '^Histórico denunciado [0-9]+$')
  ) RETURNING p.id
) SELECT count(*) FROM removed;`,
  );
  if (!/^\d+$/.test(result)) throw new Error("Limpeza da fixture recusada.");
  await invalidateFixtureFeed();
}
