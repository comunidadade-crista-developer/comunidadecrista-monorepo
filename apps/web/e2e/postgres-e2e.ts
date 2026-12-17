import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

interface PostRow {
  id: string;
  status: string;
  deleted: boolean;
  username: string | null;
}

/** Leitura directa, sem depender da API/cache. Nunca aceita uma URL de dev. */
export function readE2ePosts(title: string): PostRow[] {
  const compose = fileURLToPath(new URL('../../../docker-compose.test.yml', import.meta.url));
  const output = execFileSync('docker', [
    'compose', '-f', compose, '-p', 'comunidade-test', 'exec', '-T',
    '-e', 'PGOPTIONS=-c default_transaction_read_only=on',
    'postgres-e2e', 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1',
    '-U', 'comunidade_e2e', '-d', 'comunidade_e2e', '-v', `title=${title}`, '-f', '-',
  ], {
    encoding: 'utf8', timeout: 15_000,
    input: `SELECT json_build_object('database', current_database(), 'posts',
      COALESCE(json_agg(json_build_object('id', p.id, 'status', p.status,
        'deleted', p.deleted_at IS NOT NULL, 'username', u.username)), '[]'::json))
      FROM posts p LEFT JOIN users u ON u.id = p.author_id WHERE p.title = :'title';`,
  });
  const result = JSON.parse(output) as { database: string; posts: PostRow[] };
  if (result.database !== 'comunidade_e2e' || !Array.isArray(result.posts)) {
    throw new Error('Leitura SQL recusada: ambiente E2E inválido.');
  }
  return result.posts;
}
