import { useInfiniteQuery } from '@tanstack/react-query';
import { fetchPosts, type FetchPostsParams, type PostFilter } from '@/lib/api/posts';
import { cacheFeed, feedKey, readCachedFeed } from '@/lib/db/cacheSync';

export interface UsePostsParams extends FetchPostsParams {
  enabled?: boolean;
}

export function postsQueryKey(params: FetchPostsParams) {
  return [
    'posts',
    params.filter ?? 'recent',
    params.category ?? 'all',
    params.gospelCardId ?? 'all',
  ] as const;
}

export function usePosts({ enabled = true, ...params }: UsePostsParams = {}) {
  const filter: PostFilter = params.filter ?? 'recent';

  return useInfiniteQuery({
    queryKey: postsQueryKey(params),
    queryFn: async ({ pageParam }) => {
      const key = feedKey({
        filter,
        category: params.category,
        gospelCardId: params.gospelCardId,
        cursor: pageParam,
      });

      try {
        const res = await fetchPosts({
          ...params,
          filter,
          cursor: pageParam,
        });
        await cacheFeed(key, res.posts, res.nextCursor);
        return res;
      } catch (err) {
        const cached = await readCachedFeed(key);
        if (cached) return cached;
        throw err;
      }
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 60_000,
    enabled,
  });
}