import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { parseArgs } from "node:util";
import {
  AdminListPostsResponse,
  AdminModerationLogResponse,
  AdminModerationResponse,
  AdminPostDetailResponse,
  CreatePostResponse,
  LoginResponse,
  MeResponse,
  RegisterResponse,
} from "@comunidade/shared";

/**
 * Etapa 7, parte do admin (manual e interactiva). Dois comandos, com um `admin:promote` entre eles:
 *
 *   pnpm --filter @comunidade/api smoke:admin register --base-url=<URL> --username=<nome>
 *   pnpm --filter @comunidade/api admin:promote <nome>     (máquina do operador, ligação directa)
 *   pnpm --filter @comunidade/api smoke:admin moderate --base-url=<URL> --username=<nome>
 *
 * `register` cria a conta real do admin e confirma que, ANTES da promoção, `/admin/posts` dá 403.
 * `moderate` inicia sessão como admin, cria duas partilhas que entram em revisão (excesso de
 * maiúsculas), aprova uma e rejeita outra, confirma o efeito no feed público e no registo de
 * moderação e apaga as duas partilhas de teste.
 *
 * Segurança: a palavra-passe e as respostas de segurança são pedidas no terminal SEM eco (recusa-se
 * correr sem TTY), nunca vão para argumentos, variáveis de ambiente, histórico nem disco. Só o
 * código de recuperação é mostrado, UMA vez, no fim de `register`: guarda-o no cofre. Os passos
 * imprimem apenas OK/FALHA, o código HTTP e o código de erro da API.
 */

const HELP = `Uso: pnpm --filter @comunidade/api smoke:admin <register|moderate> --base-url=<URL> --username=<nome>
`;

const REQUEST_TIMEOUT_MS = 30_000;
const SAFE_ERROR_CODE = /^[a-z][a-z_]{0,39}$/;

function fail(message: string): never {
  console.error(message);
  process.exit(2);
}

function parseBaseUrl(raw: string | undefined): string {
  if (!raw) fail("Falta --base-url=<URL> (ou SMOKE_BASE_URL).\n" + HELP);
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return fail("URL inválido em --base-url.");
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
    fail("Só se aceita https (http apenas para localhost).");
  }
  if (url.username !== "" || url.password !== "") {
    fail("O URL não pode ter credenciais.");
  }
  if (url.pathname !== "/" || url.search !== "" || url.hash !== "") {
    fail("Usa só a origem da API (sem caminho, query ou fragmento).");
  }
  return url.origin;
}

const { values, positionals } = parseArgs({
  options: {
    "base-url": { type: "string" },
    username: { type: "string" },
    help: { type: "boolean", default: false },
  },
  allowPositionals: true,
  strict: true,
});

if (values.help) {
  console.log(HELP);
  process.exit(0);
}

const COMMAND = positionals[0];
if (
  positionals.length !== 1 ||
  (COMMAND !== "register" && COMMAND !== "moderate")
) {
  fail(HELP);
}
const USERNAME = values.username;
if (!USERNAME) fail("Falta --username=<nome>.\n" + HELP);
const BASE = parseBaseUrl(values["base-url"] ?? process.env["SMOKE_BASE_URL"]);

// ---------------------------------------------------------------------------------------------
// Entrada de segredos (sem eco)
// ---------------------------------------------------------------------------------------------

async function askSecret(question: string): Promise<string> {
  if (!process.stdin.isTTY) {
    fail("É preciso um terminal interactivo (TTY) para pedir segredos.");
  }
  let muted = false;
  const out = new Writable({
    write(chunk, _encoding, callback) {
      if (!muted) process.stdout.write(chunk);
      callback();
    },
  });
  const rl = createInterface({
    input: process.stdin,
    output: out,
    terminal: true,
  });
  return new Promise<string>((resolve) => {
    process.stdout.write(question);
    muted = true;
    rl.question("", (answer) => {
      muted = false;
      process.stdout.write("\n");
      rl.close();
      resolve(answer);
    });
  });
}

// ---------------------------------------------------------------------------------------------
// HTTP e passos
// ---------------------------------------------------------------------------------------------

interface Reply {
  status: number;
  headers: Headers;
  body: unknown;
}

let stepStatuses: number[] = [];

async function call(
  method: string,
  path: string,
  options: {
    token?: string | undefined;
    json?: unknown;
    headers?: Record<string, string>;
  } = {},
): Promise<Reply> {
  const headers: Record<string, string> = {
    accept: "application/json",
    "user-agent": "comunidade-smoke-admin/1",
    ...options.headers,
  };
  if (options.token) headers["authorization"] = `Bearer ${options.token}`;
  let body: string | undefined;
  if (options.json !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(options.json);
  }
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body } : {}),
    redirect: "error",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const text = await res.text();
  let parsed: unknown;
  if (text.length > 0) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = undefined;
    }
  }
  stepStatuses.push(res.status);
  return { status: res.status, headers: res.headers, body: parsed };
}

function apiError(reply: Reply): string | undefined {
  const body = reply.body;
  if (typeof body !== "object" || body === null) return undefined;
  const code = (body as Record<string, unknown>)["error"];
  return typeof code === "string" && SAFE_ERROR_CODE.test(code)
    ? code
    : undefined;
}

class SmokeError extends Error {}

function expectStatus(reply: Reply, expected: number): void {
  if (reply.status === expected) return;
  const code = apiError(reply);
  throw new SmokeError(
    `esperado HTTP ${expected}, recebido ${reply.status}${code ? ` (error=${code})` : ""}`,
  );
}

function expectError(reply: Reply, status: number, code: string): void {
  expectStatus(reply, status);
  const got = apiError(reply);
  if (got !== code) {
    throw new SmokeError(`esperado error=${code}, recebido ${got ?? "nenhum"}`);
  }
}

interface Parser<T> {
  safeParse(value: unknown):
    | { success: true; data: T }
    | {
        success: false;
        error: { issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey> }> };
      };
}

function parse<T>(schema: Parser<T>, reply: Reply): T {
  const result = schema.safeParse(reply.body);
  if (result.success) return result.data;
  const fields = result.error.issues
    .slice(0, 5)
    .map((i) => i.path.map(String).join(".") || "(raiz)")
    .join(", ");
  throw new SmokeError(`resposta fora do contrato (campos: ${fields})`);
}

function check(condition: boolean, message: string): void {
  if (!condition) throw new SmokeError(message);
}

function failureReason(err: unknown): string {
  if (err instanceof SmokeError) return err.message;
  const name = err instanceof Error ? err.name : typeof err;
  const cause =
    err instanceof Error && typeof err.cause === "object" && err.cause !== null
      ? (err.cause as { code?: unknown }).code
      : undefined;
  return `erro de rede/execução (${name}${typeof cause === "string" ? `, ${cause}` : ""})`;
}

const tally = { ok: 0, fail: 0 };
let stepNumber = 0;

async function step(
  name: string,
  fn: () => Promise<string | void>,
): Promise<boolean> {
  stepNumber += 1;
  const label = `${String(stepNumber).padStart(2, "0")}. ${name}`;
  stepStatuses = [];
  const http = () =>
    stepStatuses.length > 0 ? ` [HTTP ${stepStatuses.join(",")}]` : "";
  try {
    const note = await fn();
    tally.ok += 1;
    console.log(`OK      ${label}${http()}${note ? ` — ${note}` : ""}`);
    return true;
  } catch (err) {
    tally.fail += 1;
    console.log(`FALHA   ${label}${http()} — ${failureReason(err)}`);
    return false;
  }
}

// ---------------------------------------------------------------------------------------------
// register
// ---------------------------------------------------------------------------------------------

async function runRegister(username: string): Promise<void> {
  console.log(`Registo do admin "${username}" em ${new URL(BASE).host}`);
  console.log(
    "Os segredos são pedidos sem eco; não ficam em histórico nem em disco.\n",
  );
  const password = await askSecret("Palavra-passe: ");
  const confirmation = await askSecret("Repete a palavra-passe: ");
  if (password !== confirmation) fail("As palavras-passe não coincidem.");
  const q1 = await askSecret("Resposta de segurança 1 (texto): ");
  const q2 = await askSecret("Resposta de segurança 2 (número 0-999): ");
  const q3 = await askSecret("Resposta de segurança 3 (texto): ");

  let recoveryCode: string | undefined;
  let accessToken: string | undefined;
  const registered = await step("registo da conta", async () => {
    const reply = await call("POST", "/auth/register", {
      json: {
        username,
        password,
        passwordConfirmation: confirmation,
        securityQ1: q1,
        securityQ2: q2,
        securityQ3: q3,
      },
    });
    expectStatus(reply, 201);
    const data = parse(RegisterResponse, reply);
    check(data.user.role === "user", "papel inicial deveria ser user");
    recoveryCode = data.recoveryCode;
    accessToken = data.accessToken;
  });

  if (registered) {
    await step("GET /auth/me com a sessão nova", async () => {
      const reply = await call("GET", "/auth/me", { token: accessToken });
      expectStatus(reply, 200);
      const data = parse(MeResponse, reply);
      check(data.user.username === username, "username diferente");
    });
    await step("antes de promover, /admin/posts é 403", async () => {
      const reply = await call("GET", "/admin/posts", { token: accessToken });
      expectError(reply, 403, "forbidden");
    });
  }

  console.log(`\nResumo: ${tally.ok} OK, ${tally.fail} FALHA.`);
  if (registered && recoveryCode) {
    console.log(
      "\nCÓDIGO DE RECUPERAÇÃO (mostrado UMA vez; guarda-o já no cofre e limpa o terminal):",
    );
    console.log(recoveryCode);
    console.log(
      `\nPróximo passo: pnpm --filter @comunidade/api admin:promote ${username}`,
    );
  }
  if (tally.fail > 0) process.exitCode = 1;
}

// ---------------------------------------------------------------------------------------------
// moderate
// ---------------------------------------------------------------------------------------------

const REVIEW_BODY = {
  category: "entendimento",
  title: "Verificação de moderação",
  // Mais de 50 caracteres e mais de metade das letras em maiúsculas: entra em revisão («caps»).
  content:
    "ESTA PARTILHA DE TESTE ESTÁ EM MAIÚSCULAS PARA ENTRAR EM REVISÃO DE MODERAÇÃO.",
} as const;

async function runModerate(username: string): Promise<void> {
  console.log(`Moderação como admin "${username}" em ${new URL(BASE).host}\n`);
  const password = await askSecret("Palavra-passe: ");

  let token: string | undefined;
  const loggedIn = await step("login como admin", async () => {
    const reply = await call("POST", "/auth/login", {
      json: { username, password },
    });
    expectStatus(reply, 200);
    const data = parse(LoginResponse, reply);
    check(
      data.user.role === "admin",
      "a conta não é admin (corre admin:promote e tenta de novo)",
    );
    token = data.accessToken;
  });
  if (!loggedIn) {
    process.exitCode = 1;
    return;
  }

  const created: { approve?: string; reject?: string } = {};
  for (const which of ["approve", "reject"] as const) {
    await step(
      `criar partilha de teste (${which}) que entra em revisão`,
      async () => {
        const reply = await call("POST", "/posts", {
          token,
          json: {
            ...REVIEW_BODY,
            title: `${REVIEW_BODY.title} (${which})`,
          },
          headers: { "idempotency-key": `smoke-${randomUUID()}` },
        });
        expectStatus(reply, 201);
        const data = parse(CreatePostResponse, reply);
        check(
          data.status === "pending_review",
          `esperado pending_review, recebido ${data.status}`,
        );
        created[which] = data.post.id;
      },
    );
  }
  const toApprove = created.approve;
  const toReject = created.reject;

  if (toApprove && toReject) {
    await step(
      "lista de revisão contém as duas partilhas, com sinal «caps»",
      async () => {
        const reply = await call(
          "GET",
          "/admin/posts?status=pending_review&limit=50",
          { token },
        );
        expectStatus(reply, 200);
        const data = parse(AdminListPostsResponse, reply);
        for (const id of [toApprove, toReject]) {
          const item = data.posts.find((p) => p.id === id);
          check(item !== undefined, "partilha em falta na lista de revisão");
          check(
            item?.reviewFlags.includes("caps") === true,
            "faltou o sinal caps",
          );
        }
      },
    );
    await step("detalhe de uma partilha em revisão", async () => {
      const reply = await call("GET", `/admin/posts/${toApprove}`, { token });
      expectStatus(reply, 200);
      const data = parse(AdminPostDetailResponse, reply);
      check(data.post.status === "pending_review", "estado inesperado");
    });
    await step("rejeitar com motivo curto é recusado (validação)", async () => {
      const reply = await call("POST", `/admin/posts/${toReject}/reject`, {
        token,
        json: { reason: "curto" },
      });
      expectStatus(reply, 400);
    });
    await step("aprovar uma partilha", async () => {
      const reply = await call("POST", `/admin/posts/${toApprove}/approve`, {
        token,
        json: { note: "Aprovada no smoke da Etapa 7." },
      });
      expectStatus(reply, 200);
      const data = parse(AdminModerationResponse, reply);
      check(data.post.status === "published", "esperado published");
      check(data.post.publishedAt !== null, "faltou publishedAt");
    });
    await step("rejeitar a outra partilha", async () => {
      const reply = await call("POST", `/admin/posts/${toReject}/reject`, {
        token,
        json: { reason: "Rejeitada no smoke da Etapa 7." },
      });
      expectStatus(reply, 200);
      const data = parse(AdminModerationResponse, reply);
      check(data.post.status === "rejected", "esperado rejected");
    });
    await step("decidir de novo é conflito (invalid_state)", async () => {
      expectError(
        await call("POST", `/admin/posts/${toApprove}/approve`, {
          token,
          json: {},
        }),
        409,
        "invalid_state",
      );
      expectError(
        await call("POST", `/admin/posts/${toReject}/approve`, {
          token,
          json: {},
        }),
        409,
        "invalid_state",
      );
    });
    await step("a aprovada é pública; a rejeitada não", async () => {
      expectStatus(await call("GET", `/posts/${toApprove}`), 200);
      expectError(await call("GET", `/posts/${toReject}`), 404, "not_found");
    });
    await step("registo de moderação tem as duas decisões", async () => {
      const reply = await call("GET", "/admin/moderation-log?limit=50", {
        token,
      });
      expectStatus(reply, 200);
      const data = parse(AdminModerationLogResponse, reply);
      check(
        data.entries.some(
          (e) => e.postId === toApprove && e.action === "approved",
        ),
        "falta o registo «approved»",
      );
      check(
        data.entries.some(
          (e) => e.postId === toReject && e.action === "rejected",
        ),
        "falta o registo «rejected»",
      );
    });
  }

  for (const [which, id] of [
    ["aprovada", toApprove],
    ["rejeitada", toReject],
  ] as const) {
    if (!id) continue;
    await step(`limpeza: apagar a partilha ${which}`, async () => {
      const reply = await call("DELETE", `/posts/${id}`, { token });
      expectStatus(reply, 200);
      check(
        typeof reply.body === "object" &&
          reply.body !== null &&
          (reply.body as Record<string, unknown>)["deleted"] === true,
        "esperado deleted=true",
      );
    });
  }

  console.log(`\nResumo: ${tally.ok} OK, ${tally.fail} FALHA.`);
  if (tally.fail > 0) {
    console.log(
      "Moderação INCOMPLETA: ver as linhas FALHA. Partilhas de teste podem ter ficado por apagar.",
    );
    process.exitCode = 1;
  } else {
    console.log("Moderação OK.");
  }
}

const main = COMMAND === "register" ? runRegister : runModerate;
main(USERNAME).catch((err: unknown) => {
  console.error(`Erro inesperado (${failureReason(err)}).`);
  process.exit(1);
});
