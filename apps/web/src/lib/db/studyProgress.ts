import { getActiveOwnerId } from '../auth/sessionOwner';
import { db } from './dexie';

export interface ReadStateValues {
  read: boolean;
  understood: boolean;
}

export async function updateStudyProgress(ownerId: string, slug: string, patch: Partial<ReadStateValues>): Promise<void> {
  if (getActiveOwnerId() !== ownerId) return;
  await db.transaction('rw', db.studyProgress, async () => {
    const current = await db.studyProgress.get([ownerId, slug]);
    if (getActiveOwnerId() !== ownerId) return;
    await db.studyProgress.put({
      ownerId, slug,
      read: current?.read ?? false,
      understood: current?.understood ?? false,
      ...patch,
      updatedAt: Date.now(),
    });
  });
}
