import { db } from "./dexie";
import type { PostEffect } from "../sync/postEffects";

/** Only update known reports; never invent a server report ID from an outbox operation. */
export async function reconcileReportCache(
  ownerId: string,
  effect: PostEffect,
) {
  if (effect.remove || !("viewerReportStatus" in effect)) return;
  await db.reportPages
    .where("ownerId")
    .equals(ownerId)
    .modify((row) => {
      const status = effect.viewerReportStatus;
      const previous = row.page.reports.find(
        (report) => report.postId === effect.postId,
      );
      if (!previous) return;
      row.page.reports = row.page.reports.flatMap((report) => {
        if (report.postId !== effect.postId) return [report];
        if (
          (row.filter === "open" && status !== "open") ||
          (row.filter === "closed" && status === "open")
        )
          return [];
        return [{ ...report, status }];
      });
      // Counts remain the last server snapshot, not an optimistic total.
    });
}
