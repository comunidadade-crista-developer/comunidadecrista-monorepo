import { ListPostsResponse, StudyParticipationResponse } from '@comunidade/shared';
import type { z } from 'zod';
import { apiRequest } from './client';

export type Post = z.infer<typeof ListPostsResponse>['posts'][number] & { reportPending?: boolean };
export type PostFilter = 'recent' | 'top' | 'liked';
export type PostCategory = 'entendimento' | 'ensinamento' | 'letra_cancao';

export interface FetchPostsParams {
  filter?: PostFilter;
  category?: PostCategory;
  gospelCardId?: string;
  gospelCardSlug?: string;
  cursor?: string;
  limit?: number;
}

export interface PostsPage {
  posts: Post[];
  nextCursor: string | null;
}

export async function fetchPosts(
  params: FetchPostsParams,
  expectedOwnerId: string,
  signal?: AbortSignal,
): Promise<PostsPage> {
  const search = new URLSearchParams();
  if (params.filter) search.set('filter', params.filter);
  if (params.category) search.set('category', params.category);
  if (params.gospelCardId) search.set('gospelCardId', params.gospelCardId);
  if (params.gospelCardSlug) search.set('gospelCardSlug', params.gospelCardSlug);
  if (params.cursor) search.set('cursor', params.cursor);
  if (params.limit) search.set('limit', String(params.limit));

  const qs = search.toString();
  return apiRequest(`/posts${qs ? `?${qs}` : ''}`, {
    schema: ListPostsResponse,
    expectedOwnerId,
    signal,
  });
}
export function fetchStudyParticipation(ownerId: string, signal: AbortSignal) {
  return apiRequest('/posts/study-participation', {
    schema: StudyParticipationResponse,
    expectedOwnerId: ownerId,
    signal,
  });
}
