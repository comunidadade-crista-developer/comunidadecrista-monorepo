import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { fetchAdminPost, fetchAdminReview } from "@/lib/api/admin";

export function useAdminReview(ownerId: string) {
  return useInfiniteQuery({
    queryKey: ["admin", ownerId, "review"],
    queryFn: ({ pageParam, signal }) =>
      fetchAdminReview(ownerId, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}

export function useAdminPost(ownerId: string, id: string) {
  return useQuery({
    queryKey: ["admin", ownerId, "post", id],
    queryFn: ({ signal }) => fetchAdminPost(ownerId, id, signal),
  });
}
