import { useToast } from '@/components/Toast';
import type { Post } from '@/lib/api/posts';
import { enqueueOp } from '@/lib/sync/enqueue';
import { useAuthStore } from '@/lib/stores/authStore';
import { getActiveOwnerId } from '@/lib/auth/sessionOwner';

export function useLikePost() {
  const toast = useToast();
  const ownerId = useAuthStore((s) => s.user?.id ?? null);

  return (post: Post) => {
    if (!ownerId || getActiveOwnerId() !== ownerId) return;
    const wasLiked = post.isLiked;
    // A interface só projecta a intenção depois de a outbox a guardar.
    void enqueueOp({
      ownerId,
      type: wasLiked ? 'post.unlike' : 'post.like',
      payload: { postId: post.id },
    }).catch(() => {
      if (getActiveOwnerId() !== ownerId) return;
      toast.push('error', 'Não foi possível guardar o Amém.');
    });
  };
}
