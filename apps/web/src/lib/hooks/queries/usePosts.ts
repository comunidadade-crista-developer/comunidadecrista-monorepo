import { useInfiniteQuery } from "@tanstack/react-query";
import { ApiError } from "@/lib/api/client";
import {
  fetchPosts,
  type FetchPostsParams,
  type PostFilter,
  type PostsPage,
} from "@/lib/api/posts";
import { getActiveOwnerId } from "@/lib/auth/sessionOwner";
import { cacheFeed, feedKey, readCachedFeed } from "@/lib/db/cacheSync";
import { useAuthStore } from "@/lib/stores/authStore";
import { useOwnedOutbox } from "../useOwnedOutbox";
import { projectPendingPosts } from "@/lib/sync/postEffects";
import { postsQueryKey } from "./postsKeys";

export interface UsePostsParams extends FetchPostsParams {
  enabled?: boolean;
}

export function usePosts({ enabled = true, ...params }: UsePostsParams = {}) {
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const status = useAuthStore((s) => s.status);
  const ownerId =
    status === "authenticated" && getActiveOwnerId() === userId ? userId : null;
  const filter: PostFilter = params.filter ?? "recent";

  const { ops } = useOwnedOutbox();

  return useInfiniteQuery({
    queryKey: postsQueryKey(ownerId, params),
    queryFn: async ({ pageParam, signal }) => {
      const assertOwner = () => {
        if (!ownerId || getActiveOwnerId() !== ownerId || signal.aborted) {
          throw new ApiError(0, "account_changed");
        }
      };
      if (!ownerId) throw new ApiError(0, "account_changed");
      assertOwner();
      const key = feedKey({
        ownerId,
        filter,
        category: params.category,
        gospelCardId: params.gospelCardSlug
          ? `slug:${params.gospelCardSlug}`
          : params.gospelCardId,
        limit: params.limit,
        cursor: pageParam,
      });

      // O cache é específico da conta e só substitui falhas de conectividade.
      const offline = async () => {
        const cached = await readCachedFeed(key);
        assertOwner();
        if (cached) return cached;
        throw new ApiError(0, "offline_no_cache");
      };
      if (!navigator.onLine) return offline();

      let res: PostsPage;
      try {
        res = await fetchPosts(
          { ...params, filter, cursor: pageParam },
          ownerId,
          signal,
        );
      } catch (err) {
        assertOwner();
        if (err instanceof TypeError) return offline();
        throw err;
      }
      assertOwner();
      if (
        params.gospelCardSlug &&
        res.posts.some(
          (post) =>
            post.gospelCardSlug !== params.gospelCardSlug ||
            (params.category && post.category !== params.category),
        )
      ) {
        // Não misturar ensinamentos, mesmo perante uma API antiga ou resposta inválida.
        throw new ApiError(502, "invalid_context");
      }
      try {
        await cacheFeed(key, res.posts, res.nextCursor);
      } catch {
        // Um erro de quota/armazenamento não invalida a resposta online.
      }
      assertOwner();
      return res;
    },
    select: (data) => ({
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        posts: projectPendingPosts(page.posts, ops, filter),
      })),
    }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 60_000,
    // O queryFn também lê IndexedDB, portanto deve correr sem rede.
    networkMode: "always",
    refetchOnReconnect: "always",
    retry: (count, err) =>
      navigator.onLine &&
      count < 1 &&
      !(err instanceof ApiError && (err.status === 0 || err.status === 401)),
    enabled: enabled && ownerId !== null,
  });
}
