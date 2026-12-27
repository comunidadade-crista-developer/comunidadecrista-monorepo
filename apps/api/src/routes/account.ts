import {
  ChangePasswordRequest,
  ChangePasswordResponse,
  containsUsername,
  ChangeUsernameRequest,
  ChangeUsernameResponse,
  DeleteAccountRequest,
  DeleteAccountResponse,
  ErrorResponse,
} from "@comunidade/shared";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import type { JwtService } from "../auth/jwt.js";
import { requireAuth } from "../auth/middleware.js";
import type { PasswordService } from "../auth/password.js";
import { createRecoveryService, recoveryGeneration } from "../auth/recovery.js";
import type { RateLimiters } from "../auth/rate-limit.js";
import type { FeedCache } from "../cache/feed-cache.js";
import { isUniqueViolation } from "../errors.js";
import type { Database } from "../db/client.js";
import type { Env } from "../env.js";
import { accountDeletionRepo } from "../repositories/account-deletion.js";
import { changePasswordAndRevoke } from "../repositories/password-change.js";
import { usersRepo } from "../repositories/users.js";

export interface AccountRoutesOptions {
  env: Env;
  db: Database;
  password: PasswordService;
  jwt: JwtService;
  limiters: RateLimiters;
  feedCache: FeedCache;
}

export async function accountRoutes(
  app: FastifyInstance,
  { env, db, password, jwt, limiters, feedCache }: AccountRoutesOptions,
): Promise<void> {
  const f = app.withTypeProvider<ZodTypeProvider>();
  const users = usersRepo(db);
  const deletion = accountDeletionRepo(db);
  const recovery = createRecoveryService(password);

  f.patch(
    "/users/me/password",
    {
      preHandler: requireAuth(jwt, db),
      schema: {
        body: ChangePasswordRequest,
        response: {
          200: ChangePasswordResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          409: ErrorResponse,
          429: ErrorResponse,
        },
      },
    },
    async (request, reply) => {
      const user = await users.findById(request.user!.id);
      if (!user) return reply.code(401).send({ error: "invalid_token" });
      if (user.deletionRequestedAt)
        return reply.code(403).send({ error: "account_inactive" });
      const rl = await limiters.checkLogin(request.clientIp, user.username);
      if (!rl.allowed)
        return reply
          .code(429)
          .header("Retry-After", String(rl.retryAfter ?? 60))
          .send({ error: "rate_limited" });
      if (
        !(await password.verifyPassword(
          user.passwordHash,
          request.body.currentPassword,
        ))
      ) {
        return reply.code(403).send({ error: "invalid_credentials" });
      }
      if (containsUsername(request.body.newPassword, user.username)) {
        return reply.code(400).send({ error: "validation_error" });
      }
      const newHash = await password.hashPassword(request.body.newPassword);
      const changed = await changePasswordAndRevoke(db, {
        userId: user.id,
        username: user.username,
        previousHash: user.passwordHash,
        newHash,
      });
      if (!changed) return reply.code(409).send({ error: "account_changed" });
      await limiters.loginSucceeded(request.clientIp, user.username);
      return reply
        .header("Cache-Control", "no-store")
        .code(200)
        .send({ status: "changed" });
    },
  );

  f.patch(
    "/users/me/username",
    {
      preHandler: requireAuth(jwt, db),
      schema: {
        body: ChangeUsernameRequest,
        response: {
          200: ChangeUsernameResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          409: ErrorResponse,
          429: ErrorResponse,
        },
      },
    },
    async (request, reply) => {
      const user = await users.findById(request.user!.id);
      if (!user) return reply.code(401).send({ error: "invalid_token" });
      if (user.deletionRequestedAt)
        return reply.code(403).send({ error: "account_inactive" });
      const rl = await limiters.checkLogin(request.clientIp, user.username);
      if (!rl.allowed)
        return reply
          .code(429)
          .header("Retry-After", String(rl.retryAfter ?? 60))
          .send({ error: "rate_limited" });
      if (
        !(await password.verifyPassword(
          user.passwordHash,
          request.body.password,
        ))
      ) {
        // 401 é reservado ao token; não desencadear refresh por uma confirmação errada.
        return reply.code(403).send({ error: "invalid_credentials" });
      }
      await limiters.loginSucceeded(request.clientIp, user.username);
      try {
        const updated = await users.renameActive(
          user.id,
          user.username,
          user.passwordHash,
          request.body.username,
        );
        if (!updated) return reply.code(409).send({ error: "account_changed" });
        await feedCache.invalidate();
        return reply
          .header("Cache-Control", "no-store")
          .code(200)
          .send({
            user: {
              id: updated.id,
              username: updated.username,
              role: updated.role,
            },
          });
      } catch (err) {
        if (isUniqueViolation(err))
          return reply.code(409).send({ error: "username_taken" });
        throw err;
      }
    },
  );

  f.post(
    "/users/me/deletion",
    {
      preHandler: requireAuth(jwt, db, { deletionReplay: true }),
      schema: {
        body: DeleteAccountRequest,
        response: {
          200: DeleteAccountResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          409: ErrorResponse,
          429: ErrorResponse,
        },
      },
    },
    async (request, reply) => {
      const user = await users.findById(request.user!.id);
      if (!user) return reply.code(401).send({ error: "invalid_token" });

      const rl = await limiters.checkLogin(request.clientIp, user.username);
      if (!rl.allowed) {
        return reply
          .code(429)
          .header("Retry-After", String(rl.retryAfter ?? 60))
          .send({ error: "rate_limited" });
      }
      // Só a repetição idempotente com credencial válida é admitida quando pendente.
      if (
        !user.deletionRequestedAt &&
        (request.user!.accessEpoch ?? null) !== user.accessEpoch
      )
        return reply.code(401).send({ error: "invalid_token" });
      // Ambos os métodos partilham os limites IP/conta; não alternar baldes.
      const body = request.body;
      const ok =
        "password" in body
          ? await password.verifyPassword(user.passwordHash, body.password)
          : (await recovery.verifyCode(
              user.recoveryCodeHash ?? (await password.getSentinelHash()),
              body.code,
            )) && !!user.recoveryCodeHash;
      if (!ok)
        return reply
          .code(
            "password" in body && body.confirmation === undefined ? 401 : 403,
          )
          .send({ error: "invalid_credentials" });

      const result = await deletion.request({
        userId: user.id,
        postsMode: request.body.postsMode,
        graceDays: env.ACCOUNT_DELETION_GRACE_DAYS,
        expectedGeneration: recoveryGeneration(user),
        expectedAccessEpoch: request.user!.accessEpoch ?? null,
      });
      if (result.outcome === "not_found") {
        return reply.code(401).send({ error: "invalid_token" });
      }
      if (result.outcome === "last_admin") {
        return reply.code(409).send({ error: "last_admin" });
      }
      if (result.outcome === "account_changed") {
        return reply.code(409).send({ error: "account_changed" });
      }
      await limiters.loginSucceeded(request.clientIp, user.username);
      // Também repetir a invalidação se o pedido já estava pendente.
      await feedCache.invalidate();
      return reply
        .header("Cache-Control", "no-store")
        .code(200)
        .send({
          status: "pending_deletion" as const,
          purgeAt: result.purgeAt.toISOString(),
        });
    },
  );
}
