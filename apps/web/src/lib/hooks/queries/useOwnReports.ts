import { useInfiniteQuery } from "@tanstack/react-query";
import { OwnReportsResponse, type OwnReportsQuery } from "@comunidade/shared";
import { apiRequest, ApiError } from "@/lib/api/client";
import { getActiveOwnerId } from "@/lib/auth/sessionOwner";
import { db } from "@/lib/db/dexie";

export const reportsOwnerKey = (ownerId: string) =>
  ["own-reports", ownerId] as const;
export function useOwnReports(
  ownerId: string,
  filter: OwnReportsQuery["filter"],
) {
  return useInfiniteQuery({
    queryKey: [...reportsOwnerKey(ownerId), filter],
    queryFn: async ({ pageParam, signal }) => {
      const assertOwner = () => {
        if (getActiveOwnerId() !== ownerId || signal.aborted)
          throw new ApiError(0, "account_changed");
      };
      assertOwner();
      const key = JSON.stringify([ownerId, filter, pageParam ?? null]);
      const offline = async () => {
        const cached = await db.reportPages.get(key);
        assertOwner();
        if (!cached || cached.ownerId !== ownerId)
          throw new ApiError(0, "offline_no_cache");
        return OwnReportsResponse.parse(cached.page);
      };
      if (!navigator.onLine) return offline();
      const search = new URLSearchParams({ filter });
      if (pageParam) search.set("cursor", pageParam);
      let page: OwnReportsResponse;
      try {
        page = await apiRequest(`/reports/mine?${search}`, {
          schema: OwnReportsResponse,
          expectedOwnerId: ownerId,
          signal,
          cache: "no-store",
        });
      } catch (err) {
        assertOwner();
        if (err instanceof TypeError) return offline();
        throw err;
      }
      assertOwner();
      try {
        await db.reportPages.put({ key, ownerId, filter, page });
      } catch {
        /* cache opcional */
      }
      assertOwner();
      return page;
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    networkMode: "always",
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
  });
}
