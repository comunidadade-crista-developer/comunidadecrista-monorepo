import { AdminListPostsResponse, AdminPostDetailResponse } from '@comunidade/shared';
import { getActiveOwnerId } from '@/lib/auth/sessionOwner';
import { ApiError, apiRequest } from './client';

/** Não consulta nem guarda conteúdo administrativo para verificar o acesso. */
export async function verifyAdminSession(ownerId: string, signal: AbortSignal): Promise<void> {
  await apiRequest('/admin/session', { expectedOwnerId: ownerId, signal, cache: 'no-store' });
}

function assertAccess(ownerId: string, signal: AbortSignal) {
  if (signal.aborted || !navigator.onLine || getActiveOwnerId() !== ownerId) throw new ApiError(0, 'admin_access_changed');
}

export async function fetchAdminReview(ownerId: string, cursor: string | undefined, signal: AbortSignal) {
  assertAccess(ownerId, signal);
  const params = new URLSearchParams({ status: 'pending_review', limit: '20' });
  if (cursor) params.set('cursor', cursor);
  const result = await apiRequest(`/admin/posts?${params}`, { schema: AdminListPostsResponse, expectedOwnerId: ownerId, signal, cache: 'no-store' });
  assertAccess(ownerId, signal);
  if (result.posts.some(post => post.status !== 'pending_review')) throw new ApiError(502, 'invalid_context');
  return result;
}

export async function fetchAdminPost(ownerId: string, id: string, signal: AbortSignal) {
  assertAccess(ownerId, signal);
  const result = await apiRequest(`/admin/posts/${encodeURIComponent(id)}`, { schema: AdminPostDetailResponse, expectedOwnerId: ownerId, signal, cache: 'no-store' });
  assertAccess(ownerId, signal);
  if (result.post.id !== id) throw new ApiError(502, 'invalid_context');
  return result;
}
