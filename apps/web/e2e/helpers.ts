import { request } from "@playwright/test";
import { Redis } from "ioredis";

import {
  E2E_API_URL as API_URL,
  E2E_REDIS_URL as REDIS_URL,
} from "./environment";

let counter = 0;
let redis: Redis | null = null;

async function getRedis(): Promise<Redis> {
  if (!redis) {
    redis = new Redis(REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      connectTimeout: 3000,
    });
    await redis.connect();
  }
  return redis;
}

/**
 * Limpa TODAS as chaves de rate limit no Redis. Chamado antes de cada teste
 * E2E para não colidir com o bucket partilhado entre execuções.
 * Usa exclusivamente o Redis da API E2E.
 */
export async function flushRateLimits(): Promise<void> {
  try {
    const client = await getRedis();
    const keys = await client.keys("rl:*");
    if (keys.length > 0) await client.del(...keys);
  } catch (err) {
    throw new Error(
      `Não foi possível limpar o Redis em ${REDIS_URL}: ${(err as Error).message}. ` +
        "Confirma que a infraestrutura E2E está a correr (pnpm docker:test:up).",
    );
  }
}

export async function closeRedis(): Promise<void> {
  if (redis) {
    await redis.quit().catch(() => {});
    redis = null;
  }
}

export interface TestUser {
  username: string;
  password: string;
  recoveryCode: string;
  accessToken: string;
  refreshToken: string;
}

export async function createTestUser(
  overrides: { username?: string; password?: string } = {},
): Promise<TestUser> {
  await flushRateLimits();

  const unique = `${Date.now()}${++counter}`;
  const username = overrides.username ?? `e2e${unique}`;
  const password = overrides.password ?? `E2e-${unique}-Pass!`;

  const api = await request.newContext();
  try {
    const res = await api.post(`${API_URL}/auth/register`, {
      data: {
        username,
        password,
        passwordConfirmation: password,
        securityQ1: "Azul",
        securityQ2: "7",
        securityQ3: "Igreja Central",
      },
    });
    if (!res.ok()) {
      throw new Error(`register failed: ${res.status()} ${await res.text()}`);
    }
    const data = (await res.json()) as {
      recoveryCode: string;
      accessToken: string;
      refreshToken: string;
    };
    return {
      username,
      password,
      recoveryCode: data.recoveryCode,
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    };
  } finally {
    await api.dispose();
  }
}

export async function resetBrowserState(page: import("@playwright/test").Page) {
  await page.addInitScript(() => {
    try {
      localStorage.clear();
    } catch {
      /* SSR */
    }
  });
}

/** Sufixo único sem dígitos: o filtro de conteúdo lê alguns UUID como telefone. */
export function textToken(): string {
  return crypto
    .randomUUID()
    .replace(/\d/g, (digit) => String.fromCharCode(103 + Number(digit)));
}
