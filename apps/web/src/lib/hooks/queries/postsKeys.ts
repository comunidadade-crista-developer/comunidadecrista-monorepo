import type { FetchPostsParams } from "@/lib/api/posts";

export function postsOwnerKey(ownerId: string | null) {
  return ["posts", ownerId] as const;
}

export function postsQueryKey(
  ownerId: string | null,
  params: FetchPostsParams,
) {
  return [
    ...postsOwnerKey(ownerId),
    params.filter ?? "recent",
    params.category ?? null,
    params.gospelCardSlug
      ? `slug:${params.gospelCardSlug}`
      : (params.gospelCardId ?? null),
    params.limit ?? null,
  ] as const;
}
