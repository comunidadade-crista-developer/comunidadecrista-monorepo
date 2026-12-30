import { PostCategory } from "@comunidade/shared";
import { getActiveOwnerId } from "../auth/sessionOwner";
import { db } from "../db/dexie";
import { useComposerStore } from "../stores/composerStore";

const text = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

/** Reabre no editor uma partilha recusada da própria conta, sem perder o texto. */
export async function editRejectedOp(id: string): Promise<void> {
  const ownerId = getActiveOwnerId();
  if (!ownerId) return;
  const op = await db.outbox.get(id);
  if (getActiveOwnerId() !== ownerId || op?.ownerId !== ownerId) return;
  if (op.type !== "post.create" || op.status !== "rejected") return;
  const category = PostCategory.safeParse(op.payload.category);
  useComposerStore.getState().open({
    title: text(op.payload.title),
    content: text(op.payload.content),
    category: category.success ? category.data : undefined,
    gospelCardSlug: text(op.payload.gospelCardSlug),
    replacesOpId: op.id,
  });
}
