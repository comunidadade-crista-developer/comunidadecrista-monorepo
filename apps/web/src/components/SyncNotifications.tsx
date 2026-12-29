import { useEffect } from "react";
import { useToast } from "./Toast";
import { getActiveOwnerId } from "@/lib/auth/sessionOwner";
import { interactionTarget } from "@/lib/sync/postEffects";
import { MAX_ATTEMPTS } from "@/lib/sync/outboxHelpers";
import { syncManager } from "@/lib/sync/syncManager";

export function SyncNotifications() {
  const { push } = useToast();
  useEffect(
    () =>
      syncManager.subscribe((event) => {
        if (
          event.type === "op.applied" &&
          event.op.ownerId === getActiveOwnerId()
        ) {
          if (event.op.type === "post.create") {
            const status = (event.result as { status?: string } | undefined)
              ?.status;
            push(
              "success",
              status === "pending_review"
                ? "A tua partilha foi enviada e está em revisão."
                : "A tua partilha foi publicada.",
            );
          } else if (event.op.type === "post.report") {
            const outcome = (event.result as { outcome?: string } | undefined)
              ?.outcome;
            push(
              "success",
              outcome === "duplicate"
                ? "Já denunciaste esta partilha."
                : "Denúncia registada. Obrigado.",
            );
          } else if (event.op.type === "post.unreport") {
            push("success", "Pedido de retirada concluído.");
          }
          return;
        }
        if (event.type !== "op.rejected" && event.type !== "op.failed") return;
        if (
          event.type === "op.rejected" &&
          event.op.type === "post.create" &&
          event.op.ownerId === getActiveOwnerId()
        ) {
          push(
            "error",
            "A tua partilha não foi aceite. Vê o motivo na partilha e usa «Editar» para a corrigir.",
            8000,
          );
          return;
        }
        if (!interactionTarget(event.op)) return;
        if (event.type === "op.failed" && event.op.attempts + 1 < MAX_ATTEMPTS)
          return;
        if (event.op.ownerId !== getActiveOwnerId()) return;
        const reason =
          event.error.code === "not_found"
            ? event.op.type === "post.unreport"
              ? "Não foi encontrada uma denúncia tua desta partilha."
              : "A partilha já não está disponível."
            : event.error.code === "forbidden"
              ? "Não tens permissão para esta acção."
              : "Não foi possível concluir a acção. Verifica a ligação e tenta novamente.";
        push("error", reason, 8000);
      }),
    [push],
  );
  return null;
}
