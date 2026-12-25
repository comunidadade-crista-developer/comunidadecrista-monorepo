import {
  decodeCursor,
  encodeCursor,
  type PostPublic,
  type PostCategory,
} from "@comunidade/shared";
import type { Executor } from "../db/client.js";
import type { FeedPage } from "../cache/feed-cache.js";
import { reportsRepo } from "../repositories/reports.js";
import { postLikesRepo, postsRepo } from "../repositories/posts.js";
import { presentOne } from "./post-presenter.js";

export async function decorateForViewer(
  page: Pick<FeedPage, "posts" | "authorIds">,
  viewerId: string | undefined,
  exec: Executor,
): Promise<PostPublic[]> {
  if (!viewerId || page.posts.length === 0) return [...page.posts];
  const ids = page.posts.map((p) => p.id);
  const [states, reports, creations] = await Promise.all([
    postLikesRepo(exec).findViewerLikeStates(viewerId, ids),
    reportsRepo(exec).findViewerStatuses(viewerId, ids),
    postsRepo(exec).findOwnCreationKeys(viewerId, ids),
  ]);
  const reportById = new Map(reports.map((r) => [r.postId, r.status]));
  const byId = new Map(states.map((state) => [state.postId, state]));
  const keyById = new Map(creations.map((row) => [row.id, row.key]));
  return page.posts.map((p, i) => {
    const isMine = page.authorIds[i] === viewerId;
    const creationKey = isMine ? keyById.get(p.id) : null;
    return {
      ...p,
      likesCount: byId.get(p.id)?.likesCount ?? p.likesCount,
      isLiked: byId.get(p.id)?.isLiked ?? false,
      isMine,
      ...(creationKey ? { creationKey } : {}),
      viewerReportStatus: reportById.get(p.id) ?? null,
    };
  });
}

/** Janela de fixação de um post publicado; a revisão não tem este limite. */
export const OWN_RECENT_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Personalização fora do Redis. O cursor continua a avançar sobre a página
 * pública original, nunca sobre o item promovido. Se o item veio de fora da
 * página, transportar o ID já entregue ao espectador permite suprimi-lo nas
 * páginas seguintes.
 */
export async function pinOwnRecentPost(
  page: FeedPage,
  viewerId: string,
  exec: Executor,
  opts: {
    category?: PostCategory | undefined;
    gospelCardId?: string | undefined;
    cursor?: string | undefined;
  },
): Promise<FeedPage> {
  let pinnedId: string | undefined;
  let result = page;
  if (opts.cursor === undefined) {
    const own = await postsRepo(exec).findLatestByAuthorInFilter(viewerId, {
      statuses: ["published", "pending_review"],
      publishedSince: new Date(Date.now() - OWN_RECENT_WINDOW_MS),
      ...(opts.category ? { category: opts.category } : {}),
      ...(opts.gospelCardId ? { gospelCardId: opts.gospelCardId } : {}),
    });
    if (!own) return page;
    const existing = page.posts.find((post) => post.id === own.id);
    const rest = page.posts
      .map((post, i) => ({ post, authorId: page.authorIds[i] ?? null }))
      .filter(({ post }) => post.id !== own.id);
    const pinned =
      existing && existing.status === own.status
        ? existing
        : await presentOne(own, exec);
    result = {
      posts: [pinned, ...rest.map(({ post }) => post)],
      authorIds: [own.authorId, ...rest.map(({ authorId }) => authorId)],
      nextCursor: page.nextCursor,
    };
    if (!existing) pinnedId = own.id;
  } else {
    const cursor = decodeCursor(opts.cursor, "recent");
    if (cursor?.k !== "recent" || !cursor.pinnedId) return page;
    pinnedId = cursor.pinnedId;
    // O cursor é controlado pelo cliente: só suprimir um post do próprio
    // espectador, nunca alterar permissões nem ocultar um post alheio.
    const rest = page.posts
      .map((post, i) => ({ post, authorId: page.authorIds[i] ?? null }))
      .filter(
        ({ post, authorId }) => post.id !== pinnedId || authorId !== viewerId,
      );
    result = {
      posts: rest.map(({ post }) => post),
      authorIds: rest.map(({ authorId }) => authorId),
      nextCursor: page.nextCursor,
    };
  }
  if (pinnedId && result.nextCursor) {
    const next = decodeCursor(result.nextCursor, "recent");
    if (next?.k === "recent") {
      result = { ...result, nextCursor: encodeCursor({ ...next, pinnedId }) };
    }
  }
  return result;
}
