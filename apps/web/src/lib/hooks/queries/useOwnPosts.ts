import { useInfiniteQuery } from "@tanstack/react-query";
import { ApiError } from "@/lib/api/client";
import { fetchOwnPosts, type OwnPostsParams, type Post } from "@/lib/api/posts";
import { getActiveOwnerId } from "@/lib/auth/sessionOwner";
import { cacheFeed, feedKey, readCachedFeed } from "@/lib/db/cacheSync";
import { useOwnedOutbox } from "../useOwnedOutbox";
import { projectPendingPosts } from "@/lib/sync/postEffects";
import { postsOwnerKey } from "./postsKeys";

export function useOwnPosts(ownerId: string, params: OwnPostsParams) {
  const { ops } = useOwnedOutbox();
  return useInfiniteQuery({
    queryKey: [
      ...postsOwnerKey(ownerId),
      "own",
      params.status ?? null,
      params.search ?? null,
    ],
    queryFn: async ({
      pageParam,
      signal,
    }): Promise<{
      posts: Post[];
      nextCursor: string | null;
      total?: number;
    }> => {
      const assertOwner = () => {
        if (getActiveOwnerId() !== ownerId || signal.aborted)
          throw new ApiError(0, "account_changed");
      };
      assertOwner();
      const key = feedKey({
        ownerId,
        filter: "own",
        category: params.status,
        gospelCardId: params.search,
        cursor: pageParam,
      });
      const offline = async () => {
        const cached = await readCachedFeed(key);
        assertOwner();
        if (!cached || cached.posts.some((post) => !post.isMine))
          throw new ApiError(0, "offline_no_cache");
        return cached;
      };
      if (!navigator.onLine) return offline();
      let page: { posts: Post[]; nextCursor: string | null; total: number };
      try {
        page = await fetchOwnPosts(params, ownerId, pageParam, signal);
      } catch (err) {
        assertOwner();
        if (err instanceof TypeError) return offline();
        throw err;
      }
      assertOwner();
      if (page.posts.some((post) => !post.isMine))
        throw new ApiError(502, "invalid_context");
      try {
        await cacheFeed(key, page.posts, page.nextCursor, page.total);
      } catch {
        /* cache opcional */
      }
      assertOwner();
      return page;
    },
    select: (data) => ({
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        posts: projectPendingPosts(page.posts, ops, "own"),
      })),
    }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    networkMode: "always",
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
    staleTime: 30_000,
    retry: false,
  });
}
