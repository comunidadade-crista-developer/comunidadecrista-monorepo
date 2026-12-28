import type { FastifyRequest, preHandlerAsyncHookHandler } from "fastify";
import type { Database } from "../db/client.js";
import { usersRepo, type AccountState } from "../repositories/users.js";
import type { AccessTokenPayload, JwtService } from "./jwt.js";

declare module "fastify" {
  interface FastifyRequest {
    user?: { id: string; role: "user" | "admin"; accessEpoch?: string };
    /**
     * Estado da conta lido do `users` pela autenticação (mesma leitura que
     * valida a época de acesso). Reutilizar em vez de voltar a consultar.
     */
    account?: AccountState;
  }
}

// A consulta é por PK, não lê hashes. Falha de BD propaga como erro transitório,
// nunca permite autenticação em aberto nem é confundida com credencial inválida.
// Devolve o estado da conta quando a época do token ainda é a actual, senão null.
async function currentAccount(
  db: Database,
  payload: AccessTokenPayload,
): Promise<AccountState | null> {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(payload.sub))
    return null;
  const account = await usersRepo(db).accountState(payload.sub);
  if (!account || account.accessEpoch !== (payload.accessEpoch ?? null))
    return null;
  return account;
}

/**
 * Conta activa do pedido autenticado, equivalente a `usersRepo.findById`
 * (nunca devolve contas já apagadas), mas sem nova consulta quando a
 * autenticação já leu o estado. Devolve null se a conta não existe ou foi apagada.
 */
export async function activeAccount(
  request: Pick<FastifyRequest, "user" | "account">,
  db: Database,
): Promise<AccountState | null> {
  if (!request.user) return null;
  const account =
    request.account ?? (await usersRepo(db).accountState(request.user.id));
  return account && !account.deletedAt ? account : null;
}

export function requireAuth(
  jwt: JwtService,
  db: Database,
  options: { deletionReplay?: true } = {},
): preHandlerAsyncHookHandler {
  return async (request, reply) => {
    const auth = request.headers.authorization;
    if (!auth?.startsWith("Bearer ")) {
      return reply.code(401).send({ error: "missing_token" });
    }
    let payload: AccessTokenPayload;
    try {
      payload = await jwt.verifyAccessToken(auth.slice(7).trim());
    } catch {
      return reply.code(401).send({ error: "invalid_token" });
    }
    // Só a rota de apagamento pode aceitar uma repetição autenticada por credencial
    // quando pendente. A autorização da mutação é revalidada sob lock nessa rota.
    if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(payload.sub))
      return reply.code(401).send({ error: "invalid_token" });
    if (!options.deletionReplay) {
      const account = await currentAccount(db, payload);
      if (!account) return reply.code(401).send({ error: "invalid_token" });
      request.account = account;
    }
    request.user = {
      id: payload.sub,
      role: payload.role,
      ...(payload.accessEpoch ? { accessEpoch: payload.accessEpoch } : {}),
    };
  };
}

export function optionalAuth(
  jwt: JwtService,
  db: Database,
): preHandlerAsyncHookHandler {
  return async (request, reply) => {
    const auth = request.headers.authorization;
    if (auth === undefined) return;
    if (!auth.startsWith("Bearer ")) {
      return reply.code(401).send({ error: "invalid_token" });
    }
    let payload: AccessTokenPayload;
    try {
      payload = await jwt.verifyAccessToken(auth.slice(7).trim());
    } catch {
      return reply.code(401).send({ error: "invalid_token" });
    }
    const account = await currentAccount(db, payload);
    if (!account) return reply.code(401).send({ error: "invalid_token" });
    request.account = account;
    request.user = {
      id: payload.sub,
      role: payload.role,
      ...(payload.accessEpoch ? { accessEpoch: payload.accessEpoch } : {}),
    };
  };
}

export function requireAdmin(db: Database): preHandlerAsyncHookHandler {
  return async (request, reply) => {
    if (!request.user) {
      return reply.code(401).send({ error: "unauthenticated" });
    }
    // Revalida na DB (estado lido pela autenticação, ou lido agora se esta não
    // correu): protege contra JWT antigo / utilizador despromovido.
    const user = await activeAccount(request, db);
    // Conta em apagamento também perde o acesso (o JWT pode ainda não ter expirado).
    if (!user || user.deletionRequestedAt || user.role !== "admin") {
      return reply.code(403).send({ error: "forbidden" });
    }
  };
}
