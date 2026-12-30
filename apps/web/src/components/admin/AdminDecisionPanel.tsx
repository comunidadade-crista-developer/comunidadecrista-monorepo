import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AdminApproveRequest,
  AdminRejectRequest,
  ADMIN_NOTE_MAX,
  ADMIN_REJECT_REASON_MIN,
  type PostStatus,
} from "@comunidade/shared";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Dialog } from "@/components/Dialog";
import { decideAdminPost, fetchAdminPost } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { getActiveOwnerId } from "@/lib/auth/sessionOwner";
import {
  useAdminCommunityInvalidation,
  useAdminDenied,
} from "./AdminQueryScope";
import { statusLabels } from "./AdminPostSummary";

type Action = "approve" | "reject";
type Outcome =
  "confirmed" | "conflict" | "uncertain" | "refused" | "rate_limited";

export function AdminDecisionPanel({
  ownerId,
  id,
  title,
  status,
  refreshing,
}: {
  ownerId: string;
  id: string;
  title: string;
  status: PostStatus;
  refreshing: boolean;
}) {
  const client = useQueryClient();
  const deny = useAdminDenied();
  const invalidateCommunity = useAdminCommunityInvalidation();
  const active = useRef<AbortController | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [needsRead, setNeedsRead] = useState<Outcome | null>(null);
  const [message, setMessage] = useState("");
  const key = ["admin", ownerId, "post", id];
  const valid =
    action === "approve"
      ? AdminApproveRequest.safeParse(text.trim() ? { note: text } : {}).success
      : AdminRejectRequest.safeParse({ reason: text }).success;
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );

  function close() {
    setAction(null);
    setText("");
  }
  function denied(error: unknown) {
    if (error instanceof ApiError && [401, 403].includes(error.status)) {
      deny(error);
      return true;
    }
    return false;
  }
  async function reconcile(outcome: Outcome, controller: AbortController) {
    setNeedsRead(outcome);
    // Nunca repetir o POST: obter conteúdo, estado e auditoria numa leitura nova.
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    try {
      await client.cancelQueries({ queryKey: key, exact: true });
      const detail = await fetchAdminPost(ownerId, id, controller.signal);
      if (active.current !== controller) return;
      if (
        controller.signal.aborted ||
        !navigator.onLine ||
        getActiveOwnerId() !== ownerId
      )
        throw new ApiError(0, "admin_access_changed");
      await client.cancelQueries({ queryKey: key, exact: true });
      if (active.current !== controller) return;
      if (
        controller.signal.aborted ||
        !navigator.onLine ||
        getActiveOwnerId() !== ownerId
      )
        throw new ApiError(0, "admin_access_changed");
      client.setQueryData(key, detail);
      void client.invalidateQueries({ queryKey: ["admin", ownerId, "review"] });
      void client.invalidateQueries({
        queryKey: ["admin", ownerId, "reports"],
      });
      void client.invalidateQueries({ queryKey: ["admin", ownerId, "audit"] });
      invalidateCommunity(ownerId);
      setNeedsRead(null);
      const prefix =
        outcome === "confirmed"
          ? "Decisão confirmada pelo servidor."
          : outcome === "conflict"
            ? "O estado mudou antes da decisão."
            : outcome === "rate_limited"
              ? "Limite de decisões atingido. Aguarda antes de tentar novamente."
              : outcome === "refused"
                ? "O servidor recusou o pedido."
                : "Não foi possível confirmar o resultado do pedido original.";
      setMessage(
        `${prefix} Estado actual: ${statusLabels[detail.post.status]}. ${detail.post.status === "pending_review" ? (outcome === "uncertain" ? "O pedido anterior pode ainda estar em processamento. Revê o conteúdo e confirma o estado antes de uma nova decisão explícita." : "Revê o conteúdo antes de uma nova decisão explícita.") : "Consulta as decisões anteriores."}`,
      );
    } catch (error) {
      if (active.current !== controller) return;
      if (denied(error)) return;
      if (error instanceof ApiError && error.status === 404) {
        setMessage(
          "A publicação já não está disponível. Volta à fila de revisão.",
        );
        return;
      }
      setMessage(
        outcome === "confirmed"
          ? "Decisão confirmada, mas não foi possível actualizar o detalhe."
          : "Resultado não confirmado. Consulta o estado antes de decidir novamente.",
      );
    } finally {
      window.clearTimeout(timer);
    }
  }
  async function run(readOnly?: Outcome) {
    if (
      active.current ||
      !navigator.onLine ||
      (!readOnly &&
        (!action ||
          !valid ||
          status !== "pending_review" ||
          refreshing ||
          needsRead))
    )
      return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setMessage("");
    let outcome: Outcome = readOnly ?? "uncertain";
    try {
      if (!readOnly && action) {
        const timer = window.setTimeout(() => controller.abort(), 12_000);
        try {
          await decideAdminPost(ownerId, id, action, text, controller.signal);
          outcome = "confirmed";
        } catch (error) {
          if (active.current !== controller || denied(error)) return;
          outcome =
            error instanceof ApiError && error.status === 409
              ? "conflict"
              : error instanceof ApiError && error.status === 429
                ? "rate_limited"
                : error instanceof ApiError && [400, 404].includes(error.status)
                  ? "refused"
                  : "uncertain";
        } finally {
          window.clearTimeout(timer);
        }
        if (active.current !== controller) return;
        invalidateCommunity(ownerId);
        setNeedsRead(outcome);
        close();
      }
      // Um timeout do POST não deve cancelar a leitura de reconciliação.
      if (controller.signal.aborted) {
        if (!navigator.onLine) {
          setMessage(
            "Ligação interrompida. Consulta o estado antes de decidir novamente.",
          );
          return;
        }
        const readController = new AbortController();
        active.current = readController;
        try {
          await reconcile(outcome, readController);
        } finally {
          if (active.current === readController) {
            active.current = null;
            setBusy(false);
          }
        }
      } else await reconcile(outcome, controller);
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-semibold text-lg">Decisão de moderação</h2>
      {message && <p role="status">{message}</p>}
      {busy && needsRead && (
        <p role="status">A consultar estado e decisões anteriores…</p>
      )}
      {needsRead ? (
        <Button
          variant="secondary"
          loading={busy}
          onClick={() => {
            void run(needsRead);
          }}
        >
          Consultar estado novamente
        </Button>
      ) : status === "pending_review" ? (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={busy || refreshing}
            onClick={() => setAction("approve")}
          >
            Aprovar
          </Button>
          <Button
            variant="danger"
            className="bg-[#991b1b] text-white"
            disabled={busy || refreshing}
            onClick={() => setAction("reject")}
          >
            Rejeitar
          </Button>
        </div>
      ) : (
        <p>Esta publicação não está em revisão.</p>
      )}
      {action && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !busy) close();
          }}
          title={
            action === "approve"
              ? "Aprovar publicação?"
              : "Rejeitar publicação?"
          }
          description={
            action === "approve"
              ? "A publicação ficará visível e as denúncias abertas serão resolvidas como publicação mantida."
              : "A publicação permanecerá indisponível e as denúncias abertas serão resolvidas como publicação removida. O motivo será apresentado ao autor."
          }
        >
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void run();
            }}
          >
            <p className="break-words text-sm">
              Publicação: <strong>{title}</strong>
            </p>
            <label className="flex flex-col gap-2">
              {action === "approve"
                ? "Nota interna (opcional)"
                : "Motivo da rejeição (obrigatório)"}
              <textarea
                className="border rounded p-2 bg-[color:var(--color-surface)] w-full"
                rows={4}
                maxLength={ADMIN_NOTE_MAX}
                value={text}
                disabled={busy}
                onChange={(event) => setText(event.target.value)}
              />
            </label>
            <p className="text-sm">
              {action === "reject"
                ? `Mínimo de ${ADMIN_REJECT_REASON_MIN} caracteres · `
                : ""}
              {text.length}/{ADMIN_NOTE_MAX}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={close}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant={action === "reject" ? "danger" : "primary"}
                className={
                  action === "reject"
                    ? "bg-[#991b1b] text-white"
                    : "bg-[#166534] text-white"
                }
                disabled={!valid || refreshing || status !== "pending_review"}
                loading={busy}
              >
                Confirmar {action === "approve" ? "aprovação" : "rejeição"}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </Card>
  );
}
