import {
  ErrorResponse,
  LoginRequest,
  LogoutRequest,
  MeResponse,
  PASSWORD_MESSAGES,
  RefreshRequest,
  RecoverResetRequest,
  RecoverVerifyRequest,
  RegisterRequest,
  containsUsername,
} from "@comunidade/shared";
import type {
  LoginResponse,
  RecoverResetResponse,
  RecoverVerifyResponse,
  RefreshResponse,
  RegisterResponse,
} from "@comunidade/shared";
import { isUniqueViolation } from "../errors.js";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { uuidv7 } from "uuidv7";
import type { JwtService } from "../auth/jwt.js";
import { requireAuth } from "../auth/middleware.js";
import type { PasswordService } from "../auth/password.js";
import type { RateLimiters } from "../auth/rate-limit.js";
import { generateRefreshToken, hashRefreshToken } from "../auth/refresh.js";
import {
  recoveryGeneration,
  recoveryLookup,
  type RecoveryService,
} from "../auth/recovery.js";
import type { Database } from "../db/client.js";
import type { FeedCache } from "../cache/feed-cache.js";
import type { Env } from "../env.js";
import {
  accountDeletionRepo,
  withinDeletionGrace,
} from "../repositories/account-deletion.js";
import { recoveryRepo } from "../repositories/recovery.js";
import { refreshTokensRepo, usersRepo } from "../repositories/users.js";

export interface AuthRoutesOptions {
  env: Env;
  db: Database;
  password: PasswordService;
  recovery: RecoveryService;
  jwt: JwtService;
  limiters: RateLimiters;
  feedCache: FeedCache;
}

const RECOVERY_WARNING =
  "Guarda este código num lugar seguro. Não voltará a ser mostrado. Usa-o para recuperar a conta se esqueceres a palavra-passe.";

export async function authRoutes(
  app: FastifyInstance,
  opts: AuthRoutesOptions,
): Promise<void> {
  const f = app.withTypeProvider<ZodTypeProvider>();
  const { env, db, password, recovery, jwt, limiters, feedCache } = opts;
  const users = usersRepo(db);
  const tokens = refreshTokensRepo(db);
  const resets = recoveryRepo(db);
  const deletion = accountDeletionRepo(db);

  const refreshTtlMs = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

  f.post(
    "/auth/register",
    { schema: { body: RegisterRequest } },
    async (request, reply) => {
      const rl = await limiters.checkRegister(request.clientIp);
      if (!rl.allowed) {
        return reply
          .code(429)
          .header("Retry-After", String(rl.retryAfter ?? 60))
          .send({ error: "rate_limited" });
      }

      const body = request.body;
      const existing = await users.findByUsername(body.username);
      if (existing) {
        return reply.code(409).send({ error: "username_taken" });
      }

      const [passwordHash, q1, q2, q3] = await Promise.all([
        password.hashPassword(body.password),
        password.hashAnswer(body.securityQ1),
        password.hashAnswer(body.securityQ2),
        password.hashAnswer(body.securityQ3),
      ]);

      const code = recovery.generate();
      const recoveryCodeHash = await recovery.hashCode(code.canonical);

      let user;
      try {
        user = await users.create({
          username: body.username,
          passwordHash,
          recoveryCodeHash,
          recoveryLookup: recoveryLookup(
            code.canonical,
            env.RECOVERY_LOOKUP_SECRET,
          ),
          securityQ1Hash: q1,
          securityQ2Hash: q2,
          securityQ3Hash: q3,
          avatarSeed: `seed-${uuidv7()}`,
        });
      } catch (err) {
        if (isUniqueViolation(err)) {
          return reply.code(409).send({ error: "username_taken" });
        }
        // O errorHandler regista só o tipo do erro: o `err` completo traz a query e os
        // parâmetros (hashes da palavra-passe, das respostas e do código de recuperação).
        throw err;
      }

      const familyId = uuidv7();
      const refreshToken = generateRefreshToken();
      const issued = await tokens.createForLogin(
        {
          userId: user.id,
          tokenHash: hashRefreshToken(refreshToken),
          familyId,
          expiresAt: new Date(Date.now() + refreshTtlMs),
        },
        user.passwordHash,
        false,
        user.accessEpoch,
      );
      if (!issued) return reply.code(409).send({ error: "account_changed" });

      const accessToken = await jwt.signAccessToken({
        sub: user.id,
        role: user.role,
        ...(issued.accessEpoch ? { accessEpoch: issued.accessEpoch } : {}),
      });

      const response: RegisterResponse = {
        user: { id: user.id, username: user.username, role: user.role },
        accessToken,
        refreshToken,
        recoveryCode: code.formatted,
        recoveryCodeWarning: RECOVERY_WARNING,
      };
      return reply.code(201).send(response);
    },
  );

  f.post(
    "/auth/login",
    { schema: { body: LoginRequest } },
    async (request, reply) => {
      const body = request.body;
      const rl = await limiters.checkLogin(request.clientIp, body.username);
      if (!rl.allowed) {
        return reply
          .code(429)
          .header("Retry-After", String(rl.retryAfter ?? 60))
          .send({ error: "rate_limited" });
      }

      const user = await users.findByUsername(body.username);
      const sentinel = await password.getSentinelHash();
      const currentOk = await password.verifyPassword(
        user?.passwordHash ?? sentinel,
        body.password,
      );

      const pending = user ? await resets.getPending(user.id) : null;
      const pendingOk = currentOk
        ? false
        : await password.verifyPassword(
            pending?.passwordHash ?? sentinel,
            body.password,
          );

      if (
        !user ||
        (!currentOk && !pendingOk) ||
        !withinDeletionGrace(
          user.deletionRequestedAt,
          env.ACCOUNT_DELETION_GRACE_DAYS,
        )
      ) {
        return reply.code(401).send({ error: "invalid_credentials" });
      }

      let newRecoveryCode: string | null = null;
      // Aplicar um pedido pendente muda a época de acesso: revalidar contra a nova.
      let expectedAccessEpoch = user.accessEpoch;
      // O cancelamento de recuperação por quem conhece a password actual é feito
      // atomicamente com a emissão da sessão, depois de revalidar o hash.
      if (!currentOk) {
        if (!pending || pending.effectiveAt > new Date()) {
          return reply.code(401).send({
            error: "recovery_pending",
            effectiveAt: pending?.effectiveAt.toISOString(),
          });
        }
        const code = recovery.generate();
        const applied = await resets.applyPendingIfDue({
          userId: user.id,
          expectedPasswordHash: pending.passwordHash,
          graceDays: env.ACCOUNT_DELETION_GRACE_DAYS,
          recoveryCodeHash: await recovery.hashCode(code.canonical),
          recoveryLookup: recoveryLookup(
            code.canonical,
            env.RECOVERY_LOOKUP_SECRET,
          ),
        });
        if (!applied) {
          return reply.code(401).send({ error: "invalid_credentials" });
        }
        expectedAccessEpoch = applied.accessEpoch;
        newRecoveryCode = code.formatted;
      }

      const verifiedHash = currentOk
        ? user.passwordHash
        : pending?.passwordHash;
      if (!verifiedHash)
        return reply.code(401).send({ error: "invalid_credentials" });
      // Revalidar a credencial e o prazo depois do lock, não só antes de restaurar.
      let accountRestored = false;
      if (user.deletionRequestedAt) {
        const restored = await deletion.restore(user.id, {
          passwordHash: verifiedHash,
          accessEpoch: expectedAccessEpoch,
          graceDays: env.ACCOUNT_DELETION_GRACE_DAYS,
        });
        if (restored === "gone") {
          return reply.code(401).send({ error: "invalid_credentials" });
        }
        accountRestored = restored === "restored";
        if (accountRestored) await feedCache.invalidate();
      }

      await limiters.loginSucceeded(request.clientIp, body.username);

      const familyId = uuidv7();
      const refreshToken = generateRefreshToken();
      const issued = await tokens.createForLogin(
        {
          userId: user.id,
          tokenHash: hashRefreshToken(refreshToken),
          familyId,
          expiresAt: new Date(Date.now() + refreshTtlMs),
        },
        verifiedHash,
        currentOk,
        expectedAccessEpoch,
      );
      if (!issued)
        return reply.code(401).send({ error: "invalid_credentials" });
      const { pendingRecoveryCancelled } = issued;
      await users.touchLastLogin(user.id);

      const accessToken = await jwt.signAccessToken({
        sub: user.id,
        role: user.role,
        ...(issued.accessEpoch ? { accessEpoch: issued.accessEpoch } : {}),
      });

      const response: LoginResponse = {
        user: { id: user.id, username: user.username, role: user.role },
        accessToken,
        refreshToken,
        ...(pendingRecoveryCancelled ? { pendingRecoveryCancelled: true } : {}),
        ...(accountRestored ? { accountRestored: true } : {}),
        ...(newRecoveryCode
          ? {
              recoveryCode: newRecoveryCode,
              recoveryCodeWarning: RECOVERY_WARNING,
            }
          : {}),
      };
      return reply.code(200).send(response);
    },
  );

  f.post(
    "/auth/refresh",
    { schema: { body: RefreshRequest } },
    async (request, reply) => {
      const oldHash = hashRefreshToken(request.body.refreshToken);
      const newToken = generateRefreshToken();
      const newHash = hashRefreshToken(newToken);
      const result = await tokens.rotate(
        oldHash,
        newHash,
        new Date(Date.now() + refreshTtlMs),
        env.REFRESH_REUSE_GRACE_S * 1000,
      );

      if (result.status === "not_found") {
        return reply.code(401).send({ error: "invalid_refresh" });
      }
      if (result.status === "expired") {
        return reply.code(401).send({ error: "refresh_expired" });
      }
      if (result.status === "reuse_detected") {
        request.log.warn(
          { familyId: result.familyId },
          "refresh token reuse detected — family revoked",
        );
        return reply.code(401).send({ error: "token_reuse" });
      }

      const user = await users.findById(result.userId);
      if (!user || user.deletedAt || user.deletionRequestedAt) {
        return reply.code(401).send({ error: "invalid_refresh" });
      }

      if (result.withinGrace) {
        request.log.info(
          { familyId: result.familyId },
          "refresh token reenviado dentro da janela de tolerância",
        );
      }

      const accessToken = await jwt.signAccessToken({
        sub: user.id,
        role: user.role,
        ...(result.accessEpoch ? { accessEpoch: result.accessEpoch } : {}),
      });

      const response: RefreshResponse = {
        accessToken,
        refreshToken: newToken,
      };
      return reply.code(200).send(response);
    },
  );

  f.post(
    "/auth/logout",
    { schema: { body: LogoutRequest } },
    async (request, reply) => {
      const hash = hashRefreshToken(request.body.refreshToken);
      await tokens.logoutByHash(hash);
      return reply.code(200).send({ ok: true });
    },
  );

  const authPre = requireAuth(jwt, db);

  f.get(
    "/auth/me",
    {
      preHandler: authPre,
      schema: { response: { 200: MeResponse, 401: ErrorResponse } },
    },
    async (request, reply) => {
      const user = await users.findById(request.user!.id);
      if (!user || user.deletionRequestedAt) {
        return reply.code(401).send({ error: "invalid_token" });
      }
      const response: MeResponse = {
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
          createdAt: user.createdAt.toISOString(),
        },
      };
      return reply.code(200).send(response);
    },
  );

  f.post(
    "/auth/recover/verify",
    { schema: { body: RecoverVerifyRequest } },
    async (request, reply) => {
      const body = request.body;
      const lookupOnly = body.mode === "code" && body.username === undefined;
      const lookup =
        body.mode === "code"
          ? recoveryLookup(body.code, env.RECOVERY_LOOKUP_SECRET)
          : null;
      // Balde por código derivado, nunca pelo código em claro. O limite IP é partilhado.
      const rateKey = body.username ?? `:lookup:${lookup ?? "invalid"}`;
      const rl = await limiters.checkRecover(
        request.clientIp,
        rateKey,
        body.mode,
      );
      if (!rl.allowed) {
        return reply
          .code(429)
          .header("Retry-After", String(rl.retryAfter ?? 60))
          .send({ error: "rate_limited" });
      }

      const user =
        body.username !== undefined
          ? await users.findByUsername(body.username)
          : lookup
            ? await users.findByRecoveryLookup(lookup)
            : null;
      const sentinel = await password.getSentinelHash();

      let ok: boolean;
      // CodeQL js/user-controlled-bypass: falso positivo. `body.mode` só escolhe o método de
      // recuperação (código ou perguntas); ambos verificam sempre um hash (o sentinela quando o
      // utilizador não existe, para igualar tempos) e o resultado decide o 401 logo abaixo.
      if (body.mode === "code") {
        ok = await recovery.verifyCode(
          user?.recoveryCodeHash ?? sentinel,
          body.code,
        );
      } else {
        const [a, b, c] = await Promise.all([
          password.verifyAnswer(user?.securityQ1Hash ?? sentinel, body.answer1),
          password.verifyAnswer(user?.securityQ2Hash ?? sentinel, body.answer2),
          password.verifyAnswer(user?.securityQ3Hash ?? sentinel, body.answer3),
        ]);
        ok = a && b && c;
      }

      if (!user || !ok || (body.mode === "code" && !user.recoveryCodeHash)) {
        return reply.code(401).send({ error: "invalid_recovery" });
      }

      // Revalidar após Argon2: a conta pode ter mudado entretanto.
      let current = await users.findById(user.id);
      if (
        !current ||
        !withinDeletionGrace(
          current.deletionRequestedAt,
          env.ACCOUNT_DELETION_GRACE_DAYS,
        ) ||
        recoveryGeneration(current) !== recoveryGeneration(user) ||
        (lookupOnly &&
          (current.recoveryLookup !== lookup || current.recoveryLookupBlocked))
      ) {
        return reply.code(401).send({ error: "invalid_recovery" });
      }
      if (!lookupOnly) {
        if (
          lookup &&
          !current.recoveryLookupBlocked &&
          current.recoveryLookup !== lookup
        ) {
          try {
            await users.indexRecoveryCode(current, lookup);
          } catch (err) {
            // Não escolher arbitrariamente uma das contas em caso de colisão conhecida.
            if (!isUniqueViolation(err)) throw err;
            await users.blockRecoveryLookupCollision(current, lookup);
            const blocked = await users.findById(user.id);
            if (
              !blocked ||
              !withinDeletionGrace(
                blocked.deletionRequestedAt,
                env.ACCOUNT_DELETION_GRACE_DAYS,
              ) ||
              blocked.accessEpoch !== user.accessEpoch ||
              blocked.passwordHash !== user.passwordHash ||
              blocked.recoveryCodeHash !== user.recoveryCodeHash ||
              !blocked.recoveryLookupBlocked
            ) {
              return reply.code(401).send({ error: "invalid_recovery" });
            }
            current = blocked;
          }
        }
        await limiters.recoverSucceeded(request.clientIp, rateKey, body.mode);
      }

      const recoverySession = await jwt.signRecoverySession(
        current.id,
        body.mode,
        recoveryGeneration(current),
      );
      const response: RecoverVerifyResponse = {
        recoverySession,
        expiresIn: 5 * 60,
        ...(lookupOnly ? { username: current.username } : {}),
      };
      return reply.code(200).send(response);
    },
  );

  f.post(
    "/auth/recover/reset",
    { schema: { body: RecoverResetRequest } },
    async (request, reply) => {
      let session: Awaited<ReturnType<JwtService["verifyRecoverySession"]>>;
      try {
        session = await jwt.verifyRecoverySession(request.body.recoverySession);
      } catch {
        return reply.code(401).send({ error: "invalid_recovery_session" });
      }

      const user = await users.findById(session.sub);
      if (
        !user ||
        !session.generation ||
        !withinDeletionGrace(
          user.deletionRequestedAt,
          env.ACCOUNT_DELETION_GRACE_DAYS,
        ) ||
        recoveryGeneration(user) !== session.generation
      )
        return reply.code(401).send({ error: "invalid_recovery_session" });

      if (containsUsername(request.body.newPassword, user.username)) {
        return reply.code(400).send({
          error: "validation_error",
          fields: { newPassword: PASSWORD_MESSAGES.containsUsername },
        });
      }

      const newPasswordHash = await password.hashPassword(
        request.body.newPassword,
      );
      const consumed = {
        jti: session.jti,
        expiresAt: session.expiresAt,
        generation: session.generation,
        graceDays: env.ACCOUNT_DELETION_GRACE_DAYS,
      };

      if (session.method === "code") {
        const newCode = recovery.generate();
        const outcome = await resets.completeResetWithCode({
          session: consumed,
          userId: user.id,
          passwordHash: newPasswordHash,
          recoveryCodeHash: await recovery.hashCode(newCode.canonical),
          recoveryLookup: recoveryLookup(
            newCode.canonical,
            env.RECOVERY_LOOKUP_SECRET,
          ),
        });
        if (outcome === "replayed") {
          return reply.code(401).send({ error: "invalid_recovery_session" });
        }
        const response: RecoverResetResponse = {
          status: "completed",
          recoveryCode: newCode.formatted,
          recoveryCodeWarning: RECOVERY_WARNING,
        };
        return reply.code(200).send(response);
      }

      const effectiveAt = new Date(
        Date.now() + env.RECOVERY_QUESTIONS_DELAY_HOURS * 60 * 60 * 1000,
      );
      const outcome = await resets.requestDelayedReset({
        session: consumed,
        userId: user.id,
        passwordHash: newPasswordHash,
        effectiveAt,
      });
      if (outcome === "replayed") {
        return reply.code(401).send({ error: "invalid_recovery_session" });
      }
      const response: RecoverResetResponse = {
        status: "pending",
        effectiveAt: effectiveAt.toISOString(),
      };
      return reply.code(200).send(response);
    },
  );
}
