import { useInfiniteQuery } from "@tanstack/react-query";
import {
  fetchAdminReportGroups,
  fetchAdminReports,
  type AdminReportFilter,
} from "@/lib/api/admin";

export function useAdminReportGroups(
  ownerId: string,
  status: AdminReportFilter,
) {
  return useInfiniteQuery({
    queryKey: ["admin", ownerId, "reports", "groups", status],
    queryFn: ({ pageParam, signal }) =>
      fetchAdminReportGroups(ownerId, status, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}

export function useAdminReports(
  ownerId: string,
  status: AdminReportFilter,
  postId?: string,
) {
  return useInfiniteQuery({
    queryKey: [
      "admin",
      ownerId,
      "reports",
      "individual",
      status,
      postId ?? null,
    ],
    queryFn: ({ pageParam, signal }) =>
      fetchAdminReports(ownerId, status, postId, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}
