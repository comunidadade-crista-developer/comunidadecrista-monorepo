import { randomUUID } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { pendingPasswordResets, refreshTokens, users } from "../db/schema.js";

/** O hash verificado antes da transacção tem de continuar actual. */
export async function changePasswordAndRevoke(
  db: Database,
  args: {
    userId: string;
    username: string;
    previousHash: string;
    newHash: string;
  },
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const now = new Date();
    // O UPDATE bloqueia primeiro a conta, tal como login/refresh/recuperação.
    const [updated] = await tx
      .update(users)
      // Época nova: os access tokens já emitidos deixam de valer de imediato,
      // em vez de continuarem válidos até expirarem.
      .set({
        passwordHash: args.newHash,
        accessEpoch: randomUUID(),
        updatedAt: now,
      })
      .where(
        and(
          eq(users.id, args.userId),
          eq(users.username, args.username),
          eq(users.passwordHash, args.previousHash),
          isNull(users.deletedAt),
          isNull(users.deletionRequestedAt),
        ),
      )
      .returning({ id: users.id });
    if (!updated) return false;
    await tx
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(
        and(
          eq(refreshTokens.userId, args.userId),
          isNull(refreshTokens.revokedAt),
        ),
      );
    await tx
      .delete(pendingPasswordResets)
      .where(eq(pendingPasswordResets.userId, args.userId));
    return true;
  });
}
