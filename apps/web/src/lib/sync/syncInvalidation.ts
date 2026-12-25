import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import type { Post, PostsPage } from "../api/posts";
import { getActiveOwnerId } from "../auth/sessionOwner";
import { reportsOwnerKey } from "../hooks/queries/useOwnReports";
import { postsOwnerKey } from "../hooks/queries/postsKeys";
import {
  applyPostEffect,
  interactionTarget,
  settledPostEffect,
} from "./postEffects";
import { matchesCreatedPost, prependCreatedPost } from "./createdPostEffect";
import { syncManager } from "./syncManager";

type PostsInfinite = InfiniteData<PostsPage>;

/** Apenas a conta proprietária pode receber o resultado personalizado do sync. */
export function subscribeSyncInvalidation(
  queryClient: QueryClient,
): () => void {
  return syncManager.subscribe((event) => {
    if (event.type !== "op.applied" && event.type !== "op.rejected") return;
    const ownerId = event.op.ownerId;
    if (!ownerId || getActiveOwnerId() !== ownerId) return;

    if (event.op.type === "post.report" || event.op.type === "post.unreport") {
      const queryKey = reportsOwnerKey(ownerId);
      void queryClient
        .cancelQueries({ queryKey })
        .then(() => {
          if (getActiveOwnerId() === ownerId)
            return queryClient.invalidateQueries({ queryKey });
        })
        .catch(() => {});
    }
    if (interactionTarget(event.op)) {
      const effect = settledPostEffect(
        event.op,
        event.type === "op.applied" ? "applied" : "rejected",
        event.type === "op.applied" ? event.result : event.error,
      );
      const ownerKey = postsOwnerKey(ownerId);
      void queryClient
        .cancelQueries({ queryKey: ownerKey })
        .then(() => {
          if (getActiveOwnerId() !== ownerId) return;
          if (effect) {
            for (const [key] of queryClient.getQueriesData({
              queryKey: ownerKey,
            })) {
              queryClient.setQueryData<PostsInfinite>(
                key,
                (old) =>
                  old && {
                    ...old,
                    pages: old.pages.map((page) => ({
                      ...page,
                      posts: applyPostEffect(
                        page.posts,
                        effect,
                        String(key[2]),
                      ),
                    })),
                  },
              );
            }
          }
          return queryClient.invalidateQueries({ queryKey: ownerKey });
        })
        .catch(() => {});
      return;
    }
    if (event.type !== "op.applied" || event.op.type !== "post.create") return;
    const result = event.result as { post?: Post } | undefined;
    const realPost = result?.post;
    const ownerKey = postsOwnerKey(ownerId);

    // Cancelar uma leitura anterior à publicação, inclusive sem dados em cache.
    // Depois, actualizar primeiras páginas recentes compatíveis e pedir ao servidor os filtros.
    void queryClient
      .cancelQueries({ queryKey: ownerKey })
      .then(() => {
        if (getActiveOwnerId() !== ownerId) return;
        if (realPost?.isMine) {
          for (const [key] of queryClient.getQueriesData({
            queryKey: ownerKey,
          })) {
            if (!matchesCreatedPost(realPost, key[2], key[3], key[4])) continue;
            queryClient.setQueryData<PostsInfinite>(key, (old) => {
              if (
                !old ||
                old.pages.length === 0 ||
                old.pages.some((page) =>
                  page.posts.some((p) => p.id === realPost.id),
                )
              )
                return old;
              return {
                ...old,
                pages: old.pages.map((page, i) =>
                  i === 0
                    ? {
                        ...page,
                        posts: prependCreatedPost(page.posts, realPost),
                      }
                    : page,
                ),
              };
            });
          }
        }
        // O servidor decide ordenação, filtros, moderação e paginação.
        return queryClient.invalidateQueries({ queryKey: ownerKey });
      })
      .catch(() => {
        // A publicação já foi aceite; falhas de refetch não repetem a operação.
      });
  });
}
