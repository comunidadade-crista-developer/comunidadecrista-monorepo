import type { Post } from "../api/posts";

/** Chaves feed-v5 e postsQueryKey partilham estes três elementos. */
export function matchesRecentFeed(
  post: Post,
  filter: unknown,
  category: unknown,
  context: unknown,
): boolean {
  return (
    post.status === "published" &&
    filter === "recent" &&
    (category == null || category === post.category) &&
    (context == null ||
      (post.gospelCardSlug !== null &&
        context === `slug:${post.gospelCardSlug}`))
  );
}

export function prependCreatedPost(posts: Post[], post: Post): Post[] {
  return posts.some((entry) => entry.id === post.id) ? posts : [post, ...posts];
}

/** Gestão privada: só inserir em primeiras páginas sem pesquisa, para não
 * aproximar a semântica de pesquisa do PostgreSQL no cliente. */
export function matchesCreatedPost(
  post: Post,
  filter: unknown,
  category: unknown,
  context: unknown,
): boolean {
  if (filter === "own")
    return (
      post.isMine &&
      (category == null || category === post.status) &&
      (context == null || context === "")
    );
  return matchesRecentFeed(post, filter, category, context);
}
