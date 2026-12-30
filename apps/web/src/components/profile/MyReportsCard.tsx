import { useId, useRef, useState } from "react";
import type {
  OwnReportsQuery,
  OwnReportsResponse,
  ReportCategory,
  ViewerReportStatus,
} from "@comunidade/shared";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ReportPostDialog } from "@/components/sections/ReportPostDialog";
import { useToast } from "@/components/Toast";
import { ApiError } from "@/lib/api/client";
import { getActiveOwnerId } from "@/lib/auth/sessionOwner";
import { useOwnReports } from "@/lib/hooks/queries/useOwnReports";
import { useOwnedOutbox } from "@/lib/hooks/useOwnedOutbox";
import { useOnline } from "@/lib/hooks/useOnline";
import { enqueueOp, removeOp, retryOp } from "@/lib/sync/enqueue";

const categories: Record<ReportCategory, string> = {
  spam: "Spam ou publicidade",
  off_topic: "Fora do tema",
  offensive: "Ofensa ou desrespeito",
  doctrine: "Ensino contrário à Palavra",
  other: "Outro motivo",
};
const statuses: Record<ViewerReportStatus, string> = {
  open: "Em análise",
  resolved_kept: "Publicação mantida",
  resolved_removed: "Publicação removida",
  withdrawn: "Retirada",
};
type Report = OwnReportsResponse["reports"][number];

export function MyReportsCard({ ownerId }: { ownerId: string }) {
  const filterId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<OwnReportsQuery["filter"]>("all");
  const [selected, setSelected] = useState<Report | null>(null);
  const query = useOwnReports(ownerId, filter);
  const { ops, isLoading } = useOwnedOutbox();
  const online = useOnline();
  const toast = useToast();
  const relevant = ops.filter(
    (op) =>
      (op.type === "post.report" || op.type === "post.unreport") &&
      op.status !== "synced",
  );
  const pending = relevant.filter(
    (op) => op.status === "pending" || op.status === "syncing",
  );
  const summary = query.data?.pages[0];
  const reports = [
    ...new Map(
      (query.data?.pages.flatMap((page) => page.reports) ?? []).map(
        (report) => [report.id, report],
      ),
    ).values(),
  ];
  const busy = (postId: string) =>
    pending.some((op) => op.payload.postId === postId);
  const hasWithdrawal = (postId: string) =>
    relevant.some(
      (op) => op.type === "post.unreport" && op.payload.postId === postId,
    );
  async function withdraw() {
    if (
      !selected ||
      getActiveOwnerId() !== ownerId ||
      isLoading ||
      hasWithdrawal(selected.postId) ||
      !reports.some((r) => r.id === selected.id && r.status === "open")
    )
      return false;
    try {
      await enqueueOp({
        ownerId,
        type: "post.unreport",
        payload: { postId: selected.postId },
      });
      if (getActiveOwnerId() !== ownerId) return false;
      toast.push("info", "Retirada guardada para envio.");
      return true;
    } catch {
      if (getActiveOwnerId() === ownerId)
        toast.push("error", "Não foi possível guardar o pedido.");
      return false;
    }
  }
  return (
    <div className="profile-history-body flex flex-col gap-3">
      <Card className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-2xl font-semibold" data-testid="reports-open">
              {summary?.open ?? "—"}
            </p>
            <p>Abertas</p>
          </div>
          <div>
            <p className="text-2xl font-semibold" data-testid="reports-closed">
              {summary?.closed ?? "—"}
            </p>
            <p>Fechadas</p>
          </div>
        </div>
        <p className="text-sm text-[color:var(--color-text-muted)]">
          Totais da última consulta ao servidor.{" "}
          {!online && "Dados guardados; podem estar desactualizados."}
        </p>
        <div className="flex flex-col gap-2">
          <label htmlFor={filterId}>Estado da denúncia</label>
          <select
            id={filterId}
            className="min-h-11 rounded-[var(--radius-md)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3"
            value={filter}
            onChange={(e) => {
              const value = e.target.value;
              if (value === "all" || value === "open" || value === "closed") {
                if (value !== filter) listRef.current?.scrollTo({ top: 0 });
                setFilter(value);
              }
            }}
          >
            <option value="all">Todas</option>
            <option value="open">Abertas</option>
            <option value="closed">Fechadas</option>
          </select>
        </div>
      </Card>
      <div
        ref={listRef}
        className="profile-history-list flex flex-col gap-3"
        role="region"
        aria-label="Lista das minhas denúncias"
        tabIndex={0}
      >
        {relevant.length > 0 && (
          <Card className="flex flex-col gap-3">
            <h2 className="font-semibold">Fila local de denúncias</h2>
            {relevant.map((op) => (
              <div
                key={op.id}
                className="flex flex-col gap-2 border-b border-[color:var(--color-border)] pb-2 last:border-0"
              >
                <p className="text-sm">
                  {op.type === "post.report" ? "Denúncia" : "Retirada"} ·{" "}
                  {String(op.payload.postId ?? "")}
                </p>
                <p role="status" className="text-sm">
                  {op.status === "failed"
                    ? "Falhou"
                    : op.status === "rejected"
                      ? "Pedido recusado"
                      : "Aguardando envio"}
                </p>
                {op.status === "failed" && (
                  <Button
                    variant="secondary"
                    onClick={() => void retryOp(op.id)}
                  >
                    Tentar novamente
                  </Button>
                )}
                {(op.status === "failed" || op.status === "rejected") && (
                  <Button variant="ghost" onClick={() => void removeOp(op.id)}>
                    Descartar pedido local
                  </Button>
                )}
              </div>
            ))}
          </Card>
        )}
        {query.isLoading && <p role="status">A carregar denúncias…</p>}
        {query.error && (
          <Card className="flex flex-col gap-2">
            <p role="status">
              {query.error instanceof ApiError &&
              query.error.code === "offline_no_cache"
                ? "Este filtro ainda não está disponível sem ligação à Internet."
                : "Não foi possível actualizar as denúncias."}
            </p>
            {online && (
              <Button variant="secondary" onClick={() => void query.refetch()}>
                Tentar novamente
              </Button>
            )}
          </Card>
        )}
        {query.isSuccess && reports.length === 0 && (
          <Card>Sem denúncias neste filtro.</Card>
        )}
        {reports.map((report) => (
          <Card
            key={report.id}
            data-testid="own-report"
            className="flex flex-col gap-2"
          >
            <h2 className="font-semibold">{statuses[report.status]}</h2>
            <p className="text-sm">
              {categories[report.category]} ·{" "}
              {new Date(report.createdAt).toLocaleDateString("pt-PT")}
            </p>
            <p className="text-xs break-all text-[color:var(--color-text-muted)]">
              Referência da partilha: {report.postId}
            </p>
            {report.reason && (
              <p className="text-sm break-words">
                O teu motivo: {report.reason}
              </p>
            )}
            {busy(report.postId) && (
              <p role="status" className="text-sm">
                Pedido a sincronizar
              </p>
            )}
            {report.status === "open" && (
              <Button
                variant="secondary"
                disabled={
                  isLoading ||
                  busy(report.postId) ||
                  hasWithdrawal(report.postId)
                }
                onClick={() => setSelected(report)}
              >
                Retirar denúncia
              </Button>
            )}
          </Card>
        ))}
        {query.hasNextPage && (
          <Button
            variant="secondary"
            loading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            Ver mais
          </Button>
        )}
      </div>
      {selected && (
        <ReportPostDialog
          withdraw
          onConfirm={withdraw}
          onOpenChange={(open) => {
            if (!open) setSelected(null);
          }}
        />
      )}
    </div>
  );
}
