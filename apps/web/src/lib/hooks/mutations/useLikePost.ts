import type { InfiniteData } from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/components/Toast';
import type { Post } from '@/lib/api/posts';
import { enqueueOp } from '@/lib/sync/enqueue';
import { ApiError } from '@/lib/api/client';

interface PostPage {
  posts: Post[];
  nextCursor: string | null;
}
type PostsInfinite = InfiniteData<PostPage>;

export function useLikePost() {
  const queryClient = useQueryClient();
  const toast = useToast();

  return (post: Post) => {
    const wasLiked = post.isLiked;
    const nextLiked = !wasLiked;

    // Optimistic
    queryClient.setQueriesData<PostsInfinite>({ queryKey: ['posts'] }, (old) => {
      if (!old) return old;
      return {
        ...old,
        pages: old.pages.map((page) => ({
          ...page,
          posts: page.posts.map((p) =>
            p.id === post.id
              ? {
                  ...p,
                  isLiked: nextLiked,
                  likesCount: Math.max(0, p.likesCount + (nextLiked ? 1 : -1)),
                }
              : p,
          ),
        })),
      };
    });

    void enqueueOp({
      type: wasLiked ? 'post.unlike' : 'post.like',
      payload: { postId: post.id },
    }).catch((err) => {
      // Reverter
      queryClient.setQueriesData<PostsInfinite>({ queryKey: ['posts'] }, (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            posts: page.posts.map((p) =>
              p.id === post.id
                ? {
                    ...p,
                    isLiked: wasLiked,
                    likesCount: post.likesCount,
                  }
                : p,
            ),
          })),
        };
      });
      toast.push(
        'error',
        err instanceof ApiError ? `Não foi possível: ${err.code}` : 'Não foi possível guardar.',
      );
    });
  };
}