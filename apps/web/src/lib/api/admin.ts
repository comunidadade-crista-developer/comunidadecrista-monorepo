import {
  AdminListPostsResponse,
  AdminPostDetailResponse,
  AdminApproveRequest,
  AdminRejectRequest,
  AdminModerationResponse,
  AdminReportGroupsResponse,
  AdminReportListResponse,
  AdminModerationLogResponse,
  type AdminModerationAction,
  type AdminReportStatus,
} from "@comunidade/shared";
import { getActiveOwnerId } from "@/lib/auth/sessionOwner";
import { ApiError, apiRequest } from "./client";

/** Não consulta nem guarda conteúdo administrativo para verificar o acesso. */
export async function verifyAdminSession(
  ownerId: string,
  signal: AbortSignal,
): Promise<void> {
  await apiRequest("/admin/session", {
    expectedOwnerId: ownerId,
    signal,
    cache: "no-store",
  });
}

function assertAccess(ownerId: string, signal: AbortSignal) {
  if (signal.aborted || !navigator.onLine || getActiveOwnerId() !== ownerId)
    throw new ApiError(0, "admin_access_changed");
}

export async function fetchAdminReview(
  ownerId: string,
  cursor: string | undefined,
  signal: AbortSignal,
) {
  assertAccess(ownerId, signal);
  const params = new URLSearchParams({ status: "pending_review", limit: "20" });
  if (cursor) params.set("cursor", cursor);
  const result = await apiRequest(`/admin/posts?${params}`, {
    schema: AdminListPostsResponse,
    expectedOwnerId: ownerId,
    signal,
    cache: "no-store",
  });
  assertAccess(ownerId, signal);
  if (result.posts.some((post) => post.status !== "pending_review"))
    throw new ApiError(502, "invalid_context");
  return result;
}

export async function fetchAdminPost(
  ownerId: string,
  id: string,
  signal: AbortSignal,
) {
  assertAccess(ownerId, signal);
  const result = await apiRequest(`/admin/posts/${encodeURIComponent(id)}`, {
    schema: AdminPostDetailResponse,
    expectedOwnerId: ownerId,
    signal,
    cache: "no-store",
  });
  assertAccess(ownerId, signal);
  if (result.post.id !== id) throw new ApiError(502, "invalid_context");
  return result;
}

export async function decideAdminPost(
  ownerId: string,
  id: string,
  action: "approve" | "reject",
  text: string,
  signal: AbortSignal,
) {
  assertAccess(ownerId, signal);
  const body =
    action === "approve"
      ? AdminApproveRequest.parse(text.trim() ? { note: text } : {})
      : AdminRejectRequest.parse({ reason: text });
  const result = await apiRequest(
    `/admin/posts/${encodeURIComponent(id)}/${action}`,
    {
      method: "POST",
      body,
      schema: AdminModerationResponse,
      expectedOwnerId: ownerId,
      signal,
      cache: "no-store",
      skipAuthRetry: true,
    },
  );
  assertAccess(ownerId, signal);
  if (
    result.post.id !== id ||
    result.post.status !== (action === "approve" ? "published" : "rejected")
  )
    throw new ApiError(502, "invalid_context");
  return result;
}

export async function fetchAdminReportGroups(
  ownerId: string,
  status: AdminReportFilter,
  cursor: string | undefined,
  signal: AbortSignal,
) {
  assertAccess(ownerId, signal);
  const params = new URLSearchParams({ status, limit: "20" });
  if (cursor) params.set("cursor", cursor);
  const result = await apiRequest(`/admin/reports/groups?${params}`, {
    schema: AdminReportGroupsResponse,
    expectedOwnerId: ownerId,
    signal,
    cache: "no-store",
  });
  assertAccess(ownerId, signal);
  return result;
}

export type AdminReportFilter = AdminReportStatus | "all";
export async function fetchAdminReports(
  ownerId: string,
  status: AdminReportFilter,
  postId: string | undefined,
  cursor: string | undefined,
  signal: AbortSignal,
) {
  assertAccess(ownerId, signal);
  const params = new URLSearchParams({ status, limit: "20" });
  if (postId) params.set("postId", postId);
  if (cursor) params.set("cursor", cursor);
  const result = await apiRequest(`/admin/reports?${params}`, {
    schema: AdminReportListResponse,
    expectedOwnerId: ownerId,
    signal,
    cache: "no-store",
  });
  assertAccess(ownerId, signal);
  if (
    result.reports.some(
      (r) =>
        (status !== "all" && r.status !== status) ||
        (postId && r.postId !== postId),
    )
  )
    throw new ApiError(502, "invalid_context");
  return result;
}

export async function fetchAdminAudit(
  ownerId: string,
  action: AdminAuditFilter,
  postId: string | undefined,
  cursor: string | undefined,
  signal: AbortSignal,
) {
  assertAccess(ownerId, signal);
  const params = new URLSearchParams({ limit: "20" });
  if (action !== "all") params.set("action", action);
  if (postId) params.set("postId", postId);
  if (cursor) params.set("cursor", cursor);
  const result = await apiRequest(`/admin/moderation-log?${params}`, {
    schema: AdminModerationLogResponse,
    expectedOwnerId: ownerId,
    signal,
    cache: "no-store",
  });
  assertAccess(ownerId, signal);
  if (
    result.entries.some(
      (entry) =>
        (action !== "all" && entry.action !== action) ||
        (postId && entry.postId !== postId),
    )
  )
    throw new ApiError(502, "invalid_context");
  return result;
}

export type AdminAuditFilter = AdminModerationAction | "all";
