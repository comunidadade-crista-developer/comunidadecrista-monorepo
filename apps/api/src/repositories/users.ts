import { and, eq, gt, inArray, isNull, lt, or } from "drizzle-orm";
import type { Database, Executor } from "../db/client.js";
import { pendingPasswordResets, refreshTokens, users } from "../db/schema.js";
import type {
  NewRefreshToken,
  NewUser,
  RefreshToken,
  User,
} from "../db/schema.js";

export type RotateResult =
  | {
      status: "ok";
      newTokenId: string;
      userId: string;
      familyId: string;
      /** O token apresentado já tinha sido rotacionado, mas dentro da janela de tolerância. */
      withinGrace: boolean;
      accessEpoch: string | null;
    }
  | { status: "not_found" }
  | { status: "reuse_detected"; familyId: string }
  | { status: "expired" };

/**
 * Estado mínimo da conta usado em cada pedido autenticado: uma única leitura
 * por PK, sem hashes nem dados pessoais.
 */
export type AccountState = Pick<
  User,
  "role" | "accessEpoch" | "deletionRequestedAt" | "deletedAt"
>;

export function usersRepo(db: Executor) {
  return {
    async accountState(id: string): Promise<AccountState | null> {
      const [row] = await db
        .select({
          role: users.role,
          accessEpoch: users.accessEpoch,
          deletionRequestedAt: users.deletionRequestedAt,
          deletedAt: users.deletedAt,
        })
        .from(users)
        .where(eq(users.id, id))
        .limit(1);
      return row ?? null;
    },

    async matchesAccessEpoch(
      id: string,
      epoch: string | null,
    ): Promise<boolean> {
      const [row] = await db
        .select({ accessEpoch: users.accessEpoch })
        .from(users)
        .where(eq(users.id, id))
        .limit(1);
      return !!row && row.accessEpoch === epoch;
    },

    async findById(id: string): Promise<User | null> {
      const [row] = await db
        .select()
        .from(users)
        .where(and(eq(users.id, id), isNull(users.deletedAt)))
        .limit(1);
      return row ?? null;
    },

    async findManyByIds(ids: string[]): Promise<User[]> {
      if (ids.length === 0) return [];
      return db.select().from(users).where(inArray(users.id, ids));
    },

    async findByUsername(username: string): Promise<User | null> {
      const [row] = await db
        .select()
        .from(users)
        .where(and(eq(users.username, username), isNull(users.deletedAt)))
        .limit(1);
      return row ?? null;
    },

    async findByRecoveryLookup(lookup: string): Promise<User | null> {
      const [row] = await db
        .select()
        .from(users)
        .where(
          and(
            eq(users.recoveryLookup, lookup),
            eq(users.recoveryLookupBlocked, false),
            isNull(users.deletedAt),
          ),
        )
        .limit(1);
      return row ?? null;
    },

    async indexRecoveryCode(user: User, lookup: string): Promise<void> {
      if (!user.recoveryCodeHash || user.recoveryLookupBlocked) return;
      await db
        .update(users)
        .set({ recoveryLookup: lookup })
        .where(
          and(
            eq(users.id, user.id),
            eq(users.recoveryCodeHash, user.recoveryCodeHash),
            isNull(users.deletedAt),
            eq(users.recoveryLookupBlocked, false),
          ),
        );
    },

    /** Uma colisão detectada em códigos legados desactiva a pesquisa para ambas as contas.
     * O método com nome continua disponível; só a substituição do código retira o bloqueio. */
    async blockRecoveryLookupCollision(
      user: User,
      lookup: string,
    ): Promise<void> {
      if (!user.recoveryCodeHash) return;
      await db
        .update(users)
        .set({ recoveryLookupBlocked: true })
        .where(
          or(
            eq(users.recoveryLookup, lookup),
            and(
              eq(users.id, user.id),
              eq(users.recoveryCodeHash, user.recoveryCodeHash),
            ),
          ),
        );
    },

    async create(data: NewUser): Promise<User> {
      const [row] = await db.insert(users).values(data).returning();
      return row!;
    },

    async updateUsername(id: string, username: string): Promise<User | null> {
      const [row] = await db
        .update(users)
        .set({ username, updatedAt: new Date() })
        .where(eq(users.id, id))
        .returning();
      return row ?? null;
    },

    /** Não alterar uma conta entretanto modificada, desactivada ou apagada. */
    async renameActive(
      id: string,
      previousUsername: string,
      passwordHash: string,
      username: string,
    ): Promise<User | null> {
      const [row] = await db
        .update(users)
        .set({ username, updatedAt: new Date() })
        .where(
          and(
            eq(users.id, id),
            eq(users.username, previousUsername),
            eq(users.passwordHash, passwordHash),
            isNull(users.deletedAt),
            isNull(users.deletionRequestedAt),
          ),
        )
        .returning();
      return row ?? null;
    },

    async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
      await db
        .update(users)
        .set({ passwordHash, updatedAt: new Date() })
        .where(eq(users.id, id));
    },

    async updateRecoveryCodeHash(
      id: string,
      hash: string | null,
    ): Promise<void> {
      await db
        .update(users)
        .set({
          recoveryCodeHash: hash,
          recoveryLookup: null,
          recoveryLookupBlocked: false,
          updatedAt: new Date(),
        })
        .where(eq(users.id, id));
    },

    async softDelete(id: string): Promise<void> {
      await db
        .update(users)
        .set({
          deletedAt: new Date(),
          recoveryLookup: null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, id));
    },

    async touchLastLogin(id: string): Promise<void> {
      await db
        .update(users)
        .set({ lastLoginAt: new Date() })
        .where(eq(users.id, id));
    },
  };
}

export function refreshTokensRepo(db: Database) {
  return {
    async create(data: NewRefreshToken): Promise<RefreshToken> {
      const [row] = await db.insert(refreshTokens).values(data).returning();
      return row!;
    },

    /** Emissão de sessão só depois de revalidar o hash sob o lock da conta. */
    async createForLogin(
      data: NewRefreshToken,
      verifiedHash: string,
      cancelPending = false,
      expectedAccessEpoch?: string | null,
    ): Promise<{
      pendingRecoveryCancelled: boolean;
      accessEpoch: string | null;
    } | null> {
      return db.transaction(async (tx) => {
        const [user] = await tx
          .select({
            passwordHash: users.passwordHash,
            accessEpoch: users.accessEpoch,
          })
          .from(users)
          .where(
            and(
              eq(users.id, data.userId),
              isNull(users.deletedAt),
              isNull(users.deletionRequestedAt),
            ),
          )
          .for("update")
          .limit(1);
        if (
          !user ||
          user.passwordHash !== verifiedHash ||
          (expectedAccessEpoch !== undefined &&
            user.accessEpoch !== expectedAccessEpoch)
        )
          return null;
        let pendingRecoveryCancelled = false;
        if (cancelPending) {
          const removed = await tx
            .delete(pendingPasswordResets)
            .where(eq(pendingPasswordResets.userId, data.userId))
            .returning({ userId: pendingPasswordResets.userId });
          pendingRecoveryCancelled = removed.length > 0;
        }
        await tx.insert(refreshTokens).values(data);
        return { pendingRecoveryCancelled, accessEpoch: user.accessEpoch };
      });
    },

    async findActiveByHash(tokenHash: string): Promise<RefreshToken | null> {
      const [row] = await db
        .select()
        .from(refreshTokens)
        .where(
          and(
            eq(refreshTokens.tokenHash, tokenHash),
            isNull(refreshTokens.revokedAt),
          ),
        )
        .limit(1);
      return row ?? null;
    },

    async rotate(
      oldHash: string,
      newHash: string,
      newExpiresAt: Date,
      graceMs = 0,
    ): Promise<RotateResult> {
      return db.transaction(async (tx) => {
        const [candidate] = await tx
          .select({ userId: refreshTokens.userId })
          .from(refreshTokens)
          .where(eq(refreshTokens.tokenHash, oldHash))
          .limit(1);
        if (!candidate) return { status: "not_found" as const };
        // Lock da conta ANTES do token: serializa com alteração/recuperação da password.
        const [activeUser] = await tx
          .select({ id: users.id, accessEpoch: users.accessEpoch })
          .from(users)
          .where(
            and(
              eq(users.id, candidate.userId),
              isNull(users.deletedAt),
              isNull(users.deletionRequestedAt),
            ),
          )
          .for("update")
          .limit(1);
        if (!activeUser) return { status: "not_found" as const };
        const [row] = await tx
          .select()
          .from(refreshTokens)
          .where(eq(refreshTokens.tokenHash, oldHash))
          .for("update")
          .limit(1);

        if (!row) return { status: "not_found" as const };

        const now = new Date();

        if (row.revokedAt) {
          if (
            graceMs > 0 &&
            row.rotatedAt &&
            now.getTime() - row.rotatedAt.getTime() <= graceMs &&
            row.expiresAt > now
          ) {
            const [alive] = await tx
              .select({ id: refreshTokens.id })
              .from(refreshTokens)
              .where(
                and(
                  eq(refreshTokens.familyId, row.familyId),
                  isNull(refreshTokens.revokedAt),
                  gt(refreshTokens.expiresAt, now),
                ),
              )
              .limit(1);
            if (alive) {
              const [created] = await tx
                .insert(refreshTokens)
                .values({
                  userId: row.userId,
                  tokenHash: newHash,
                  familyId: row.familyId,
                  expiresAt: newExpiresAt,
                })
                .returning();
              return {
                status: "ok" as const,
                newTokenId: created!.id,
                userId: row.userId,
                familyId: row.familyId,
                withinGrace: true,
                accessEpoch: activeUser.accessEpoch,
              };
            }
          }

          await tx
            .update(refreshTokens)
            .set({ revokedAt: now })
            .where(
              and(
                eq(refreshTokens.familyId, row.familyId),
                isNull(refreshTokens.revokedAt),
              ),
            );
          return { status: "reuse_detected" as const, familyId: row.familyId };
        }

        if (row.expiresAt < now) {
          return { status: "expired" as const };
        }

        await tx
          .update(refreshTokens)
          .set({ revokedAt: now, rotatedAt: now })
          .where(eq(refreshTokens.id, row.id));

        const [created] = await tx
          .insert(refreshTokens)
          .values({
            userId: row.userId,
            tokenHash: newHash,
            familyId: row.familyId,
            expiresAt: newExpiresAt,
          })
          .returning();

        return {
          status: "ok" as const,
          newTokenId: created!.id,
          userId: row.userId,
          familyId: row.familyId,
          withinGrace: false,
          accessEpoch: activeUser.accessEpoch,
        };
      });
    },

    /** Logout serializado com a rotação, incluindo credenciais já rodadas. */
    async logoutByHash(tokenHash: string): Promise<void> {
      await db.transaction(async (tx) => {
        const [candidate] = await tx
          .select({ userId: refreshTokens.userId })
          .from(refreshTokens)
          .where(eq(refreshTokens.tokenHash, tokenHash))
          .limit(1);
        if (!candidate) return;
        const [account] = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.id, candidate.userId))
          .for("update")
          .limit(1);
        if (!account) return;
        const [row] = await tx
          .select()
          .from(refreshTokens)
          .where(eq(refreshTokens.tokenHash, tokenHash))
          .for("update")
          .limit(1);
        const now = new Date();
        if (!row || row.expiresAt <= now) return;
        await tx
          .update(refreshTokens)
          .set({ revokedAt: now })
          .where(
            and(
              eq(refreshTokens.familyId, row.familyId),
              isNull(refreshTokens.revokedAt),
            ),
          );
      });
    },

    async revoke(id: string): Promise<void> {
      await db
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(eq(refreshTokens.id, id));
    },

    async revokeFamily(familyId: string): Promise<void> {
      await db
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(
          and(
            eq(refreshTokens.familyId, familyId),
            isNull(refreshTokens.revokedAt),
          ),
        );
    },

    /** Apaga tokens que expiraram antes de `olderThan` (revogados ou não). */
    async purgeExpired(olderThan: Date): Promise<number> {
      const rows = await db
        .delete(refreshTokens)
        .where(lt(refreshTokens.expiresAt, olderThan))
        .returning({ id: refreshTokens.id });
      return rows.length;
    },

    async revokeAllForUser(userId: string): Promise<void> {
      await db
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(
          and(
            eq(refreshTokens.userId, userId),
            isNull(refreshTokens.revokedAt),
          ),
        );
    },
  };
}
