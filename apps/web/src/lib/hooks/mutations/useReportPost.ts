import {
  ReportRequest,
  type ReportRequest as ReportData,
} from "@comunidade/shared";
import { useToast } from "@/components/Toast";
import { getActiveOwnerId } from "@/lib/auth/sessionOwner";
import type { Post } from "@/lib/api/posts";
import { enqueueOp } from "@/lib/sync/enqueue";
import { useAuthStore } from "@/lib/stores/authStore";

export function useReportPost(post: Post) {
  const toast = useToast();
  const ownerId = useAuthStore((s) => s.user?.id ?? null);

  return async (data?: ReportData): Promise<boolean> => {
    if (!ownerId || getActiveOwnerId() !== ownerId) return false;
    if (
      post.isMine ||
      post.reportPending ||
      (data
        ? post.viewerReportStatus !== null || post.status !== "published"
        : post.viewerReportStatus !== "open")
    ) {
      toast.push(
        "error",
        "O estado da denúncia mudou. Fecha o formulário e consulta novamente a partilha.",
      );
      return false;
    }
    try {
      const payload = data
        ? { postId: post.id, ...ReportRequest.parse(data) }
        : { postId: post.id };
      await enqueueOp({
        ownerId,
        type: data ? "post.report" : "post.unreport",
        payload,
      });
      if (getActiveOwnerId() !== ownerId) return false;
      toast.push(
        "info",
        data
          ? "Denúncia guardada para envio."
          : "Retirada guardada para envio.",
      );
      return true;
    } catch {
      if (getActiveOwnerId() === ownerId)
        toast.push("error", "Não foi possível guardar o pedido.");
      return false;
    }
  };
}
