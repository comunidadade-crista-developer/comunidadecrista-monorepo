import { useToast } from "@/components/Toast";
import type { Post } from "@/lib/api/posts";
import { enqueueOp } from "@/lib/sync/enqueue";
import { useAuthStore } from "@/lib/stores/authStore";
import { getActiveOwnerId } from "@/lib/auth/sessionOwner";

export function useDeletePost() {
  const toast = useToast();
  const ownerId = useAuthStore((s) => s.user?.id ?? null);

  return (post: Post) => {
    if (!ownerId || getActiveOwnerId() !== ownerId) return;
    // A interface só projecta a intenção depois de a outbox a guardar.
    void enqueueOp({
      ownerId,
      type: "post.delete",
      payload: { postId: post.id },
    }).catch(() => {
      if (getActiveOwnerId() !== ownerId) return;
      toast.push("error", "Não foi possível apagar.");
    });
  };
}
