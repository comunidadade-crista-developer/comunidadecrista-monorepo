import type { InfiniteData } from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/components/Toast';
import type { Post } from '@/lib/api/posts';
import { enqueueOp } from '@/lib/sync/enqueue';

interface PostPage {
  posts: Post[];
  nextCursor: string | null;
}
type PostsInfinite = InfiniteData<PostPage>;

export function useDeletePost() {
  const queryClient = useQueryClient();
  const toast = useToast();

  return (post: Post) => {
    // Optimistic: remove do feed
    queryClient.setQueriesData<PostsInfinite>({ queryKey: ['posts'] }, (old) => {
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
      type: 'post.delete',
      payload: { postId: post.id },
    }).catch(() => {
      toast.push('error', 'Não foi possível apagar.');
    });
  };
}