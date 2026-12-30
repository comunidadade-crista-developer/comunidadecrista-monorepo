import { getActiveOwnerId } from "../auth/sessionOwner";
import { db } from "./dexie";

export interface ReadStateValues {
  read: boolean;
  understood: boolean;
}

export async function updateStudyProgress(
  ownerId: string,
  slug: string,
  patch: Pick<ReadStateValues, "read">,
): Promise<void> {
  if (getActiveOwnerId() !== ownerId) return;
  await db.transaction("rw", db.studyProgress, async () => {
    const current = await db.studyProgress.get([ownerId, slug]);
    if (getActiveOwnerId() !== ownerId) return;
    await db.studyProgress.put({
      ...current,
      ownerId,
      slug,
      read: patch.read,
      understood: current?.understood ?? false,
      updatedAt: Date.now(),
    });
  });
}
