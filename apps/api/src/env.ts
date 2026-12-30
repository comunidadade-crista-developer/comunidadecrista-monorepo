import "dotenv/config";
import { z } from "zod";

const booleanFromEnv = z
  .union([z.string(), z.boolean()])
  .optional()
  .transform((v) => v === true || v === "true");

const optionalSecret = z.preprocess(
  (v) => (v === "" ? undefined : v),
  z.string().min(32, "tem de ter pelo menos 32 caracteres").optional(),
);

// '' no .env conta como ausente (ex.: JWT_PUBLIC_JWK_PREVIOUS= fora de uma rotação).
const optionalString = z.preprocess(
  (v) => (v === "" ? undefined : v),
  z.string().optional(),
);

const BaseEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default("0.0.0.0"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),
  APP_VERSION: z.string().default("dev"),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  // Proxy genérico (VPS, Fly, etc.). Não usar em conjunto com EDGE_MODE=cloudflare.
  TRUST_PROXY: booleanFromEnv,
  // Nº de proxies de confiança entre o cliente e a API (só com TRUST_PROXY=true).
  TRUST_PROXY_HOPS: z.coerce.number().int().min(1).max(5).default(1),

  // Cloudflare à frente da API. Em 'cloudflare' a API só aceita pedidos que tragam o
  // cabeçalho X-Origin-Auth (injectado por uma Transform Rule) e lê o IP em CF-Connecting-IP.
  EDGE_MODE: z.enum(["none", "cloudflare"]).default("none"),
  CF_ORIGIN_SECRET: optionalSecret,
  CF_ORIGIN_SECRET_PREVIOUS: optionalSecret,

  IP_HASH_SECRET: optionalSecret,
  // 32 bytes aleatórios, representados em hexadecimal. Sem segredo, só o método antigo.
  RECOVERY_LOOKUP_SECRET: z.preprocess(
    (v) => (v === "" ? undefined : v),
    z
      .string()
      .regex(/^[a-fA-F0-9]{64}$/, "usar 32 bytes aleatórios em hexadecimal")
      .optional(),
  ),

  ACCOUNT_DELETION_GRACE_DAYS: z.coerce
    .number()
    .int()
    .min(1)
    .max(365)
    .default(30),
  MAINTENANCE_INTERVAL_MINUTES: z.coerce.number().int().min(1).default(60),
  // Dias que uma partilha apagada pelo autor se conserva (com denúncias e likes, como
  // evidência para a moderação) antes de ser eliminada de vez.
  POSTS_DELETED_RETENTION_DAYS: z.coerce
    .number()
    .int()
    .min(1)
    .max(365)
    .default(30),

  // Limite global por IP (rede de segurança contra abuso; cada rota tem os seus limites).
  // Folgado: muitos utilizadores partilham o mesmo IP (CGNAT) e as rotas de leitura têm
  // baldes próprios de 120/min.
  RATE_LIMIT_GLOBAL_MAX: z.coerce.number().int().positive().default(300),
  RATE_LIMIT_GLOBAL_WINDOW_S: z.coerce.number().int().positive().default(60),
  // Corpo máximo de um pedido. O pior caso legítimo é um /sync com 20 operações de 5000
  // caracteres (UTF-8 até 4 bytes por carácter no JSON) — 512 KiB cobre-o com folga.
  BODY_LIMIT_BYTES: z.coerce
    .number()
    .int()
    .min(1024)
    .max(10_485_760)
    .default(524_288),
  // Tempo máximo para receber o pedido completo (protege contra clientes lentos).
  REQUEST_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(120_000)
    .default(30_000),

  DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  DB_QUERY_TIMEOUT_MS: z.coerce.number().int().min(0).default(15_000),

  DATABASE_URL: z.url().optional(),
  REDIS_URL: z.url().optional(),

  JWT_PRIVATE_JWK: z.string().optional(),
  JWT_PUBLIC_JWK: z.string().optional(),
  JWT_PUBLIC_JWK_PREVIOUS: optionalString,
  JWT_ISSUER: z.string().default("comunidade-crista"),
  JWT_AUDIENCE: z.string().default("comunidade-crista-api"),
  ACCESS_TOKEN_TTL: z.string().default("15m"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  // Tolerância ao reenvio de um refresh token acabado de rotacionar (vários separadores, retry
  // após resposta perdida). Fora da janela, o reenvio é tratado como roubo e revoga a família.
  // 0 desliga a tolerância.
  REFRESH_REUSE_GRACE_S: z.coerce.number().int().min(0).max(60).default(10),
  RECOVERY_SESSION_TTL: z.string().default("5m"),
  RECOVERY_QUESTIONS_DELAY_HOURS: z.coerce
    .number()
    .int()
    .positive()
    .default(24),

  ARGON2_MEMORY_KB: z.coerce.number().int().positive().default(19456),
  ARGON2_TIME_COST: z.coerce.number().int().positive().default(2),
  ARGON2_PARALLELISM: z.coerce.number().int().positive().default(1),

  RATE_LIMIT_LOGIN_MAX: z.coerce.number().int().positive().default(5),
  RATE_LIMIT_LOGIN_WINDOW_S: z.coerce.number().int().positive().default(900),
  RATE_LIMIT_REGISTER_MAX: z.coerce.number().int().positive().default(5),
  RATE_LIMIT_REGISTER_WINDOW_S: z.coerce
    .number()
    .int()
    .positive()
    .default(3600),
  RATE_LIMIT_RECOVER_MAX: z.coerce.number().int().positive().default(5),
  RATE_LIMIT_RECOVER_WINDOW_S: z.coerce.number().int().positive().default(3600),
  RATE_LIMIT_LOGIN_IP_MAX: z.coerce.number().int().positive().default(30),
  RATE_LIMIT_LOGIN_IP_WINDOW_S: z.coerce.number().int().positive().default(900),
  RATE_LIMIT_LOGIN_ACCOUNT_MAX: z.coerce.number().int().positive().default(20),
  RATE_LIMIT_LOGIN_ACCOUNT_WINDOW_S: z.coerce
    .number()
    .int()
    .positive()
    .default(3600),
  RATE_LIMIT_RECOVER_IP_MAX: z.coerce.number().int().positive().default(20),
  RATE_LIMIT_RECOVER_IP_WINDOW_S: z.coerce
    .number()
    .int()
    .positive()
    .default(3600),
  RATE_LIMIT_RECOVER_ACCOUNT_QUESTIONS_MAX: z.coerce
    .number()
    .int()
    .positive()
    .default(5),
  RATE_LIMIT_RECOVER_ACCOUNT_QUESTIONS_WINDOW_S: z.coerce
    .number()
    .int()
    .positive()
    .default(86400),
  RATE_LIMIT_RECOVER_ACCOUNT_CODE_MAX: z.coerce
    .number()
    .int()
    .positive()
    .default(10),
  RATE_LIMIT_RECOVER_ACCOUNT_CODE_WINDOW_S: z.coerce
    .number()
    .int()
    .positive()
    .default(3600),
  // partilham o mesmo IP (CGNAT das operadoras móveis).
  RATE_LIMIT_CARDS_MAX: z.coerce.number().int().positive().default(120),
  RATE_LIMIT_CARDS_WINDOW_S: z.coerce.number().int().positive().default(60),
  // Leitura do feed de partilhas: 1 balde por utilizador autenticado e outro por IP (anónimos).
  // Folgado pelo mesmo motivo dos cards (IPs partilhados).
  RATE_LIMIT_FEED_MAX: z.coerce.number().int().positive().default(120),
  RATE_LIMIT_FEED_WINDOW_S: z.coerce.number().int().positive().default(60),
  // Escritas, por utilizador. O /sync aplica os MESMOS limites, operação a operação, para não
  // ser um atalho em volta do REST (ADR-013).
  RATE_LIMIT_POSTS_CREATE_MAX: z.coerce.number().int().positive().default(10),
  RATE_LIMIT_POSTS_CREATE_WINDOW_S: z.coerce
    .number()
    .int()
    .positive()
    .default(3600),
  RATE_LIMIT_POSTS_DELETE_MAX: z.coerce.number().int().positive().default(30),
  RATE_LIMIT_POSTS_DELETE_WINDOW_S: z.coerce
    .number()
    .int()
    .positive()
    .default(3600),
  RATE_LIMIT_LIKES_MAX: z.coerce.number().int().positive().default(120),
  RATE_LIMIT_LIKES_WINDOW_S: z.coerce.number().int().positive().default(3600),
  RATE_LIMIT_REPORTS_MAX: z.coerce.number().int().positive().default(10),
  RATE_LIMIT_REPORTS_WINDOW_S: z.coerce.number().int().positive().default(3600),
  // Pedidos /sync por utilizador (cada um com até 20 operações, já limitadas acima).
  RATE_LIMIT_SYNC_MAX: z.coerce.number().int().positive().default(240),
  RATE_LIMIT_SYNC_WINDOW_S: z.coerce.number().int().positive().default(3600),

  // Painel admin, por administrador: leituras (listas e detalhe) e decisões (aprovar/rejeitar).
  RATE_LIMIT_ADMIN_READ_MAX: z.coerce.number().int().positive().default(120),
  RATE_LIMIT_ADMIN_READ_WINDOW_S: z.coerce
    .number()
    .int()
    .positive()
    .default(60),
  RATE_LIMIT_ADMIN_WRITE_MAX: z.coerce.number().int().positive().default(30),
  RATE_LIMIT_ADMIN_WRITE_WINDOW_S: z.coerce
    .number()
    .int()
    .positive()
    .default(60),

  // Tempo máximo de um lote /sync: as operações que não chegam a correr voltam `deferred`.
  // Abaixo do timeout típico de proxies/CDN (30 s+) para o cliente receber sempre resposta.
  SYNC_BATCH_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(25_000)
    .default(8000),

  // Validade da primeira página do feed em cache (segundos). Os likes só aparecem no feed
  // público ao fim deste prazo; publicar, apagar e escalar invalidam logo.
  FEED_CACHE_TTL_S: z.coerce.number().int().min(1).max(600).default(30),

  // Worker do outbox (eventos de domínio): intervalo entre rondas e eventos por ronda.
  OUTBOX_WORKER_INTERVAL_MS: z.coerce.number().int().min(200).default(5000),
  OUTBOX_WORKER_BATCH_SIZE: z.coerce.number().int().min(1).max(200).default(50),
});

const ARGON2_MIN_MEMORY_KB = 19_456;
const ARGON2_MIN_TIME_COST = 2;

// O CORS compara origens serializadas pelo browser, não URLs de páginas.
function isProductionCorsOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    if (origin !== url.origin) return false;
    // Excepção explícita para o smoke local do backend remoto (runbook Render).
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return url.protocol === "https:" || (url.protocol === "http:" && loopback);
  } catch {
    return false;
  }
}

const EnvSchema = BaseEnvSchema.superRefine((env, ctx) => {
  if (env.EDGE_MODE === "cloudflare" && !env.CF_ORIGIN_SECRET) {
    ctx.addIssue({
      code: "custom",
      path: ["CF_ORIGIN_SECRET"],
      message: "obrigatório quando EDGE_MODE=cloudflare",
    });
  }
  if (env.EDGE_MODE === "cloudflare" && env.TRUST_PROXY) {
    ctx.addIssue({
      code: "custom",
      path: ["TRUST_PROXY"],
      message: "não combinar TRUST_PROXY com EDGE_MODE=cloudflare",
    });
  }
  if (
    env.RECOVERY_LOOKUP_SECRET &&
    env.RECOVERY_LOOKUP_SECRET === env.IP_HASH_SECRET
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["RECOVERY_LOOKUP_SECRET"],
      message: "usar um segredo independente",
    });
  }
  if (env.NODE_ENV === "production") {
    if (
      !env.CORS_ORIGIN.split(",").every((s) => isProductionCorsOrigin(s.trim()))
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["CORS_ORIGIN"],
        message:
          "usar origens HTTPS exactas, sem caminho; HTTP apenas em loopback",
      });
    }
    // Sem estes, a API arrancaria «a meio»: sem base de dados as rotas de auth não existem e
    // sem Redis o rate limit fica só em memória (por instância).
    for (const key of [
      "IP_HASH_SECRET",
      "RECOVERY_LOOKUP_SECRET",
      "DATABASE_URL",
      "REDIS_URL",
      "JWT_PRIVATE_JWK",
      "JWT_PUBLIC_JWK",
    ] as const) {
      if (!env[key]) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: "obrigatório em produção",
        });
      }
    }
    // Mínimos OWASP para argon2id (19 MiB, 2 iterações): impede um .env fraco em produção.
    if (env.ARGON2_MEMORY_KB < ARGON2_MIN_MEMORY_KB) {
      ctx.addIssue({
        code: "custom",
        path: ["ARGON2_MEMORY_KB"],
        message: `em produção tem de ser pelo menos ${ARGON2_MIN_MEMORY_KB}`,
      });
    }
    if (env.ARGON2_TIME_COST < ARGON2_MIN_TIME_COST) {
      ctx.addIssue({
        code: "custom",
        path: ["ARGON2_TIME_COST"],
        message: `em produção tem de ser pelo menos ${ARGON2_MIN_TIME_COST}`,
      });
    }
  }
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(overrides: Partial<Env> = {}): Env {
  const parsed = EnvSchema.safeParse({ ...process.env, ...overrides });
  if (!parsed.success) {
    console.error(
      "Invalid environment variables:",
      z.flattenError(parsed.error).fieldErrors,
    );
    throw new Error("Invalid environment variables");
  }
  return parsed.data;
}
