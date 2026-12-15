import type { PostPublic } from "@comunidade/shared";
import type { Executor } from "../db/client.js";
import type { FeedPage } from "../cache/feed-cache.js";
import { postLikesRepo } from "../repositories/posts.js";

export async function decorateForViewer(
  page: Pick<FeedPage, "posts" | "authorIds">,
  viewerId: string | undefined,
  exec: Executor,
): Promise<PostPublic[]> {
  if (!viewerId || page.posts.length === 0) return [...page.posts];
  const states = await postLikesRepo(exec).findViewerLikeStates(
    viewerId,
    page.posts.map((p) => p.id),
  );
  const byId = new Map(states.map((state) => [state.postId, state]));
  return page.posts.map((p, i) => ({
    ...p,
    likesCount: byId.get(p.id)?.likesCount ?? p.likesCount,
    isLiked: byId.get(p.id)?.isLiked ?? false,
    isMine: page.authorIds[i] === viewerId,
  }));
}
