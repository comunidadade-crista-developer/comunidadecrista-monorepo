import type { preHandlerAsyncHookHandler } from "fastify";
import type { Database } from "../db/client.js";
import { usersRepo } from "../repositories/users.js";
import type { AccessTokenPayload, JwtService } from "./jwt.js";

declare module "fastify" {
  interface FastifyRequest {
    user?: { id: string; role: "user" | "admin"; accessEpoch?: string };
  }
}

// A consulta é por PK, não lê hashes. Falha de BD propaga como erro transitório,
// nunca permite autenticação em aberto nem é confundida com credencial inválida.
async function currentEpoch(db: Database, payload: AccessTokenPayload) {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(payload.sub))
    return false;
  return usersRepo(db).matchesAccessEpoch(
    payload.sub,
    payload.accessEpoch ?? null,
  );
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
    if (
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(payload.sub) ||
      (!options.deletionReplay && !(await currentEpoch(db, payload)))
    )
      return reply.code(401).send({ error: "invalid_token" });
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
    if (!(await currentEpoch(db, payload)))
      return reply.code(401).send({ error: "invalid_token" });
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
    // Revalida na DB: protege contra JWT antigo / utilizador despromovido
    const user = await usersRepo(db).findById(request.user.id);
    // Conta em apagamento também perde o acesso (o JWT pode ainda não ter expirado).
    if (!user || user.deletionRequestedAt || user.role !== "admin") {
      return reply.code(403).send({ error: "forbidden" });
    }
  };
}
