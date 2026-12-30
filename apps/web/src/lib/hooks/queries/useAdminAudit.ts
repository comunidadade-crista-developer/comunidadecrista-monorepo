import { useInfiniteQuery } from "@tanstack/react-query";
import { fetchAdminAudit, type AdminAuditFilter } from "@/lib/api/admin";

export function useAdminAudit(
  ownerId: string,
  action: AdminAuditFilter,
  postId?: string,
) {
  return useInfiniteQuery({
    queryKey: ["admin", ownerId, "audit", action, postId ?? null],
    queryFn: ({ pageParam, signal }) =>
      fetchAdminAudit(ownerId, action, postId, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}
