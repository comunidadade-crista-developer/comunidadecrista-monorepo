import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import type { Post, PostsPage } from '../api/posts';
import { getActiveOwnerId } from '../auth/sessionOwner';
import { postsOwnerKey, postsQueryKey } from '../hooks/queries/postsKeys';
import { syncManager } from './syncManager';

type PostsInfinite = InfiniteData<PostsPage>;

/** Apenas a conta proprietária pode receber o resultado personalizado do sync. */
export function subscribeSyncInvalidation(queryClient: QueryClient): () => void {
  return syncManager.subscribe((event) => {
    if (event.type !== 'op.applied' || event.op.type !== 'post.create') return;
    const ownerId = event.op.ownerId;
    if (!ownerId || getActiveOwnerId() !== ownerId) return;

    const result = event.result as { post?: Post } | undefined;
    const realPost = result?.post;
    const ownerKey = postsOwnerKey(ownerId);

    // Cancelar uma leitura anterior à publicação, inclusive sem dados em cache.
    // Depois, actualizar apenas o feed recente geral e pedir ao servidor os filtros.
    void queryClient.cancelQueries({ queryKey: ownerKey }).then(() => {
      if (getActiveOwnerId() !== ownerId) return;
      if (realPost?.status === 'published') {
        queryClient.setQueryData<PostsInfinite>(postsQueryKey(ownerId, {}), (old) => {
          if (!old || old.pages.length === 0) return old;
          if (old.pages.some((page) => page.posts.some((p) => p.id === realPost.id))) return old;
          return {
            ...old,
            pages: old.pages.map((page, i) =>
              i === 0 ? { ...page, posts: [realPost, ...page.posts] } : page,
            ),
          };
        });
      }
      // O servidor decide ordenação, filtros, moderação e paginação.
      return queryClient.invalidateQueries({ queryKey: ownerKey });
    }).catch(() => {
      // A publicação já foi aceite; falhas de refetch não repetem a operação.
    });
  });
}
