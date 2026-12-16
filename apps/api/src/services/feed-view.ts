import type { PostPublic } from "@comunidade/shared";
import type { Executor } from "../db/client.js";
import type { FeedPage } from "../cache/feed-cache.js";
import { reportsRepo } from "../repositories/reports.js";
import { postLikesRepo } from "../repositories/posts.js";

export async function decorateForViewer(
  page: Pick<FeedPage, "posts" | "authorIds">,
  viewerId: string | undefined,
  exec: Executor,
): Promise<PostPublic[]> {
  if (!viewerId || page.posts.length === 0) return [...page.posts];
  const ids = page.posts.map((p) => p.id);
  const [states, reports] = await Promise.all([
    postLikesRepo(exec).findViewerLikeStates(viewerId, ids),
    reportsRepo(exec).findViewerStatuses(viewerId, ids),
  ]);
  const reportById = new Map(reports.map((r) => [r.postId, r.status]));
  const byId = new Map(states.map((state) => [state.postId, state]));
  return page.posts.map((p, i) => ({
    ...p,
    likesCount: byId.get(p.id)?.likesCount ?? p.likesCount,
    isLiked: byId.get(p.id)?.isLiked ?? false,
    isMine: page.authorIds[i] === viewerId,
    viewerReportStatus: reportById.get(p.id) ?? null,
  }));
}
