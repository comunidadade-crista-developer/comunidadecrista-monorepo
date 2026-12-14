import type { InfiniteData } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import type { Post } from '../api/posts';
import { syncManager } from './syncManager';

interface PostPage {
  posts: Post[];
  nextCursor: string | null;
}
type PostsInfinite = InfiniteData<PostPage>;

/**
 * Injeta o post real no cache de todos os feeds quando um `post.create` é
 * aplicado pelo sync. Evita o flicker (post local some → refetch → real aparece).
 */
export function subscribeSyncInvalidation(queryClient: QueryClient): () => void {
  return syncManager.subscribe((event) => {
    if (event.type !== 'op.applied') return;
    if (event.op.type !== 'post.create') return;

    const result = event.result as { post?: Post } | undefined;
    const realPost = result?.post;
    if (!realPost) return;

    queryClient.setQueriesData<PostsInfinite>({ queryKey: ['posts'] }, (old) => {
      if (!old) return old;
      const alreadyPresent = old.pages.some((page) =>
        page.posts.some((p) => p.id === realPost.id),
      );
      if (alreadyPresent) return old;

      return {
        ...old,
        pages: old.pages.map((page, i) =>
          i === 0 ? { ...page, posts: [realPost, ...page.posts] } : page,
        ),
      };
    });
  });
}