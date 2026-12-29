import { randomUUID } from "node:crypto";
import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { recoveryGeneration } from "../auth/recovery.js";
import {
  ACCOUNT_DELETION_GRACE_DAYS,
  withinDeletionGrace,
} from "./account-deletion.js";
import type { Database } from "../db/client.js";
import {
  pendingPasswordResets,
  refreshTokens,
  usedRecoverySessions,
  users,
} from "../db/schema.js";
import type { PendingPasswordReset } from "../db/schema.js";

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

export interface ConsumedSession {
  jti: string;
  expiresAt: Date;
  generation?: string;
  graceDays?: number;
}

export type ResetOutcome = "ok" | "replayed";

async function lockRecoveryAccount(
  tx: Tx,
  userId: string,
  session: ConsumedSession,
): Promise<boolean> {
  const [user] = await tx
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .for("update");
  return (
    !!user &&
    !user.deletedAt &&
    withinDeletionGrace(
      user.deletionRequestedAt,
      session.graceDays ?? ACCOUNT_DELETION_GRACE_DAYS,
    ) &&
    !!session.generation &&
    session.expiresAt > new Date() &&
    recoveryGeneration(user) === session.generation
  );
}

async function consumeSession(
  tx: Tx,
  session: ConsumedSession,
): Promise<boolean> {
  // Higiene: o jti só precisa de ser lembrado até o JWT expirar.
  await tx
    .delete(usedRecoverySessions)
    .where(lt(usedRecoverySessions.expiresAt, new Date()));
  const inserted = await tx
    .insert(usedRecoverySessions)
    .values({ jti: session.jti, expiresAt: session.expiresAt })
    .onConflictDoNothing()
    .returning({ jti: usedRecoverySessions.jti });
  return inserted.length > 0;
}

async function revokeAllTokens(tx: Tx, userId: string): Promise<void> {
  await tx
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)),
    );
}

export function recoveryRepo(db: Database) {
  return {
    async completeResetWithCode(args: {
      session: ConsumedSession;
      userId: string;
      passwordHash: string;
      recoveryCodeHash: string;
      recoveryLookup: string | null;
    }): Promise<ResetOutcome> {
      return db.transaction(async (tx) => {
        if (!(await lockRecoveryAccount(tx, args.userId, args.session)))
          return "replayed" as const;
        if (!(await consumeSession(tx, args.session)))
          return "replayed" as const;
        await tx
          .update(users)
          .set({
            passwordHash: args.passwordHash,
            recoveryCodeHash: args.recoveryCodeHash,
            recoveryLookup: args.recoveryLookup,
            recoveryLookupBlocked: false,
            accessEpoch: randomUUID(),
            updatedAt: new Date(),
          })
          .where(eq(users.id, args.userId));
        await revokeAllTokens(tx, args.userId);
        await tx
          .delete(pendingPasswordResets)
          .where(eq(pendingPasswordResets.userId, args.userId));
        return "ok" as const;
      });
    },

    async requestDelayedReset(args: {
      session: ConsumedSession;
      userId: string;
      passwordHash: string;
      effectiveAt: Date;
    }): Promise<ResetOutcome> {
      return db.transaction(async (tx) => {
        if (!(await lockRecoveryAccount(tx, args.userId, args.session)))
          return "replayed" as const;
        if (!(await consumeSession(tx, args.session)))
          return "replayed" as const;
        await tx
          .insert(pendingPasswordResets)
          .values({
            userId: args.userId,
            passwordHash: args.passwordHash,
            effectiveAt: args.effectiveAt,
          })
          .onConflictDoUpdate({
            target: pendingPasswordResets.userId,
            set: {
              passwordHash: args.passwordHash,
              requestedAt: sql`now()`,
              effectiveAt: args.effectiveAt,
            },
          });
        return "ok" as const;
      });
    },

    async getPending(userId: string): Promise<PendingPasswordReset | null> {
      const [row] = await db
        .select()
        .from(pendingPasswordResets)
        .where(eq(pendingPasswordResets.userId, userId))
        .limit(1);
      return row ?? null;
    },

    async cancelPending(userId: string): Promise<boolean> {
      const rows = await db
        .delete(pendingPasswordResets)
        .where(eq(pendingPasswordResets.userId, userId))
        .returning({ userId: pendingPasswordResets.userId });
      return rows.length > 0;
    },

    async applyPendingIfDue(args: {
      userId: string;
      expectedPasswordHash: string;
      graceDays?: number;
      recoveryCodeHash: string;
      recoveryLookup: string | null;
    }): Promise<{ accessEpoch: string } | null> {
      return db.transaction(async (tx) => {
        const [user] = await tx
          .select({
            deletedAt: users.deletedAt,
            deletionRequestedAt: users.deletionRequestedAt,
          })
          .from(users)
          .where(eq(users.id, args.userId))
          .for("update");
        if (
          !user ||
          user.deletedAt ||
          !withinDeletionGrace(
            user.deletionRequestedAt,
            args.graceDays ?? ACCOUNT_DELETION_GRACE_DAYS,
          )
        )
          return null;
        const [pending] = await tx
          .select()
          .from(pendingPasswordResets)
          .where(eq(pendingPasswordResets.userId, args.userId))
          .for("update")
          .limit(1);
        if (
          !pending ||
          pending.passwordHash !== args.expectedPasswordHash ||
          pending.effectiveAt > new Date()
        )
          return null;

        const accessEpoch = randomUUID();
        await tx
          .update(users)
          .set({
            passwordHash: pending.passwordHash,
            recoveryCodeHash: args.recoveryCodeHash,
            recoveryLookup: args.recoveryLookup,
            recoveryLookupBlocked: false,
            accessEpoch,
            updatedAt: new Date(),
          })
          .where(eq(users.id, args.userId));
        await revokeAllTokens(tx, args.userId);
        await tx
          .delete(pendingPasswordResets)
          .where(eq(pendingPasswordResets.userId, args.userId));
        return { accessEpoch };
      });
    },
  };
}
