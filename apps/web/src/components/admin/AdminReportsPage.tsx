import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { useAuthStore } from "@/lib/stores/authStore";
import type { AdminReportFilter } from "@/lib/api/admin";
import {
  useAdminReportGroups,
  useAdminReports,
} from "@/lib/hooks/queries/useAdminReports";
import {
  AdminStatus,
  dateLabel,
  reportLabels,
  ReportCounts,
} from "./AdminPostSummary";

const statuses: Record<AdminReportFilter, string> = {
  all: "Todos os estados",
  open: "Em análise",
  resolved_kept: "Publicação mantida",
  resolved_removed: "Publicação removida",
  withdrawn: "Retiradas",
};
const severities = { basic: "Básica", medium: "Média", high: "Alta" };
const statusValues = Object.keys(statuses) as AdminReportFilter[];

export default function AdminReportsPage() {
  const ownerId = useAuthStore((state) => state.user?.id);
  return ownerId ? <ReportsPage key={ownerId} ownerId={ownerId} /> : null;
}

function ReportsPage({ ownerId }: { ownerId: string }) {
  const [view, setView] = useState<"groups" | "individual">("groups");
  const [status, setStatus] = useState<AdminReportFilter>("all");
  const [selected, setSelected] = useState<{
    id: string;
    title: string;
  } | null>(null);
  return (
    <section className="flex flex-col gap-4 break-words">
      <h1 className="font-serif text-2xl">Denúncias</h1>
      <p>
        Consulta as denúncias da comunidade. Só publicações em revisão podem
        receber uma decisão.
      </p>
      <div
        role="group"
        aria-label="Perspectiva de consulta"
        className="flex flex-wrap gap-2"
      >
        <Button
          variant={view === "groups" ? "primary" : "secondary"}
          aria-pressed={view === "groups"}
          onClick={() => {
            setView("groups");
            setSelected(null);
          }}
        >
          Por publicação
        </Button>
        <Button
          variant={view === "individual" ? "primary" : "secondary"}
          aria-pressed={view === "individual"}
          onClick={() => {
            setView("individual");
            setSelected(null);
          }}
        >
          Individual
        </Button>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="admin-report-status">Estado da denúncia</label>
        <select
          id="admin-report-status"
          className="border rounded p-2 min-h-11 bg-[color:var(--color-surface)]"
          value={status}
          onChange={(e) => {
            const value = statusValues.find((v) => v === e.target.value);
            if (value) setStatus(value);
          }}
        >
          {statusValues.map((value) => (
            <option key={value} value={value}>
              {statuses[value]}
            </option>
          ))}
        </select>
      </div>
      {selected && (
        <div className="flex flex-col gap-2">
          <p>Denúncias de: {selected.title}</p>
          <Button
            variant="secondary"
            onClick={() => {
              setSelected(null);
              setView("groups");
            }}
          >
            Voltar às publicações denunciadas
          </Button>
        </div>
      )}
      {view === "groups" ? (
        <Groups
          ownerId={ownerId}
          status={status}
          onSelect={(id, title) => {
            setSelected({ id, title });
            setView("individual");
          }}
        />
      ) : (
        <Individuals ownerId={ownerId} status={status} postId={selected?.id} />
      )}
    </section>
  );
}

function Groups({
  ownerId,
  status,
  onSelect,
}: {
  ownerId: string;
  status: AdminReportFilter;
  onSelect: (id: string, title: string) => void;
}) {
  const query = useAdminReportGroups(ownerId, status);
  const groups = [
    ...new Map(
      query.data?.pages
        .flatMap((page) => page.groups)
        .map((group) => [group.postId, group] as const) ?? [],
    ).values(),
  ];
  if (query.isPending)
    return <p role="status">A carregar publicações denunciadas…</p>;
  if (query.isError)
    return (
      <ErrorState
        title="Não foi possível carregar as publicações denunciadas"
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status">
          {groups.length}{" "}
          {groups.length === 1
            ? "publicação carregada"
            : "publicações carregadas"}
        </p>
        <Button
          variant="secondary"
          disabled={query.isFetching}
          onClick={() => {
            void query.refetch();
          }}
        >
          Actualizar denúncias
        </Button>
      </div>
      <p className="text-sm">
        Da publicação mais recente à mais antiga. Os totais incluem todas as
        denúncias de cada publicação, independentemente do filtro.
      </p>
      <div
        className="admin-list flex flex-col gap-3"
        role="region"
        aria-label="Publicações denunciadas"
        tabIndex={0}
      >
        {!groups.length && <Card>Sem denúncias neste filtro.</Card>}
        {groups.map((group) => (
          <Card
            key={group.postId}
            data-testid="admin-report-group"
            className="flex flex-col gap-3"
          >
            <div className="flex flex-wrap gap-2 items-center">
              {group.postDeleted ? (
                <span>Publicação apagada</span>
              ) : (
                <AdminStatus status={group.postStatus} />
              )}
              <time dateTime={group.createdAt}>
                {dateLabel(group.createdAt)}
              </time>
            </div>
            <h2 className="font-semibold text-lg">{group.postTitle}</h2>
            <p>Por {group.author?.username ?? "[removido]"}</p>
            <p>
              {group.total} {group.total === 1 ? "denúncia" : "denúncias"} no
              total · {group.matching} neste filtro
            </p>
            <ReportCounts counts={group.openByCategory} total={group.open} />
            <div
              className="grid grid-cols-3 gap-2 text-sm"
              aria-label="Gravidade das denúncias abertas"
            >
              <div className="admin-stat">
                Alta <strong>{group.openByCategory.doctrine}</strong>
              </div>
              <div className="admin-stat">
                Média <strong>{group.openByCategory.offensive}</strong>
              </div>
              <div className="admin-stat">
                Básica{" "}
                <strong>
                  {group.openByCategory.spam +
                    group.openByCategory.off_topic +
                    group.openByCategory.other}
                </strong>
              </div>
            </div>
            <p className="text-sm">
              Contagem de denúncias abertas, não de denunciantes elegíveis para
              escalonamento.
            </p>
            {!group.postDeleted && group.postStatus !== "pending_review" && (
              <p className="text-sm">
                Não é possível aprovar ou rejeitar neste estado.
              </p>
            )}
            <Button
              variant="secondary"
              onClick={() => onSelect(group.postId, group.postTitle)}
            >
              Consultar denúncias
              <span className="sr-only">: {group.postTitle}</span>
            </Button>
            {!group.postDeleted && (
              <Link
                className="underline min-h-11 inline-flex items-center"
                to="/admin/posts/$id"
                params={{ id: group.postId }}
              >
                Analisar publicação
                <span className="sr-only">: {group.postTitle}</span>
              </Link>
            )}
          </Card>
        ))}
        {query.hasNextPage && (
          <Button
            variant="secondary"
            disabled={query.isFetching}
            loading={query.isFetchingNextPage}
            onClick={() => {
              void query.fetchNextPage();
            }}
          >
            Carregar mais
          </Button>
        )}
      </div>
    </>
  );
}

function Individuals({
  ownerId,
  status,
  postId,
}: {
  ownerId: string;
  status: AdminReportFilter;
  postId: string | undefined;
}) {
  const query = useAdminReports(ownerId, status, postId);
  const reports = [
    ...new Map(
      query.data?.pages
        .flatMap((page) => page.reports)
        .map((report) => [report.id, report] as const) ?? [],
    ).values(),
  ];
  if (query.isPending) return <p role="status">A carregar denúncias…</p>;
  if (query.isError)
    return (
      <ErrorState
        title="Não foi possível carregar as denúncias"
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status">
          {reports.length}{" "}
          {reports.length === 1 ? "denúncia carregada" : "denúncias carregadas"}
        </p>
        <Button
          variant="secondary"
          disabled={query.isFetching}
          onClick={() => {
            void query.refetch();
          }}
        >
          Actualizar denúncias
        </Button>
      </div>
      <div
        className="admin-list flex flex-col gap-3"
        role="region"
        aria-label="Denúncias individuais"
        tabIndex={0}
      >
        {!reports.length && <Card>Sem denúncias neste filtro.</Card>}
        {reports.map((report) => (
          <Card
            key={report.id}
            data-testid="admin-report-item"
            className="flex flex-col gap-2"
          >
            <strong>{statuses[report.status]}</strong>
            <h2 className="font-semibold">
              {report.postTitle ?? "Publicação indisponível"}
            </h2>
            <p>
              {reportLabels[report.category]} · Gravidade:{" "}
              {severities[report.severity]}
            </p>
            <p>
              Por {report.reporter?.username ?? "[removido]"} ·{" "}
              {dateLabel(report.createdAt)}
            </p>
            {report.reason && (
              <p className="whitespace-pre-wrap">{report.reason}</p>
            )}
            {report.resolvedAt && (
              <p>Encerrada em {dateLabel(report.resolvedAt)}</p>
            )}
            <Link
              className="underline min-h-11 inline-flex items-center"
              to="/admin/posts/$id"
              params={{ id: report.postId }}
            >
              Consultar publicação
              <span className="sr-only">
                : {report.postTitle ?? report.postId}
              </span>
            </Link>
          </Card>
        ))}
        {query.hasNextPage && (
          <Button
            variant="secondary"
            disabled={query.isFetching}
            loading={query.isFetchingNextPage}
            onClick={() => {
              void query.fetchNextPage();
            }}
          >
            Carregar mais
          </Button>
        )}
      </div>
    </>
  );
}
