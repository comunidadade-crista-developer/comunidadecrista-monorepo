import type { InfiniteData } from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/components/Toast';
import type { Post } from '@/lib/api/posts';
import { enqueueOp } from '@/lib/sync/enqueue';
import { useAuthStore } from '@/lib/stores/authStore';
import { postsOwnerKey } from '@/lib/hooks/queries/postsKeys';
import { getActiveOwnerId } from '@/lib/auth/sessionOwner';

interface PostPage {
  posts: Post[];
  nextCursor: string | null;
}
type PostsInfinite = InfiniteData<PostPage>;

export function useDeletePost() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const ownerId = useAuthStore((s) => s.user?.id ?? null);

  return (post: Post) => {
    if (!ownerId || getActiveOwnerId() !== ownerId) return;
    // Optimistic: remove do feed
    queryClient.setQueriesData<PostsInfinite>({ queryKey: postsOwnerKey(ownerId) }, (old) => {
      if (!old) return old;
      return {
        ...old,
        pages: old.pages.map((page) => ({
          ...page,
          posts: page.posts.filter((p) => p.id !== post.id),
        })),
      };
    });

    void enqueueOp({
      ownerId,
      type: 'post.delete',
      payload: { postId: post.id },
    }).catch(() => {
      if (getActiveOwnerId() !== ownerId) return;
      toast.push('error', 'Não foi possível apagar.');
    });
  };
}