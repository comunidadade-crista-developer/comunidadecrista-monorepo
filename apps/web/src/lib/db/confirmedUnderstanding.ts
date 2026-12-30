import type { StudyParticipationResponse } from "@comunidade/shared";
import { getActiveOwnerId } from "../auth/sessionOwner";
import { db } from "./dexie";

export async function recordUnderstanding(
  ownerId: string,
  slug: string,
  published: boolean,
  review: boolean,
) {
  await db.transaction("rw", db.studyProgress, async () => {
    const row = await db.studyProgress.get([ownerId, slug]);
    const confirmed = Boolean(row?.confirmedUnderstanding || published);
    if (
      Boolean(row?.confirmedUnderstanding) === confirmed &&
      Boolean(row?.understandingInReview) === review
    )
      return;
    await db.studyProgress.put({
      ...row,
      ownerId,
      slug,
      read: row?.read ?? false,
      understood: row?.understood ?? false,
      confirmedUnderstanding: confirmed,
      understandingInReview: review,
      updatedAt: Date.now(),
    });
  });
}

/** Importar apenas informação autenticada. Nunca interpretar marcas manuais como publicações. */
export async function restoreStudyParticipation(
  ownerId: string,
  cards: StudyParticipationResponse["cards"],
  started: number,
  signal: AbortSignal,
): Promise<void> {
  await db.transaction("rw", db.studyProgress, async () => {
    if (signal.aborted || getActiveOwnerId() !== ownerId) return;
    const existing = await db.studyProgress
      .where("ownerId")
      .equals(ownerId)
      .toArray();
    const localBySlug = new Map(existing.map((row) => [row.slug, row]));
    const remoteBySlug = new Map(cards.map((card) => [card.slug, card]));
    for (const row of existing) {
      if (
        row.understandingInReview &&
        row.updatedAt < started &&
        !remoteBySlug.get(row.slug)?.review
      ) {
        await db.studyProgress.update([ownerId, row.slug], {
          understandingInReview: false,
          updatedAt: Date.now(),
        });
      }
    }
    for (const card of cards) {
      const row = localBySlug.get(card.slug);
      // Uma confirmação local posterior ao pedido prevalece sobre a revisão antiga.
      const review =
        row && row.updatedAt >= started
          ? Boolean(row.understandingInReview)
          : card.review;
      await recordUnderstanding(ownerId, card.slug, card.published, review);
    }
  });
}
