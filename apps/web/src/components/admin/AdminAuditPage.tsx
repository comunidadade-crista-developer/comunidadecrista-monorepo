import { CheckCircle, ShieldCheck, XCircle } from "lucide-react";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AdminModerationLogQuery,
  type AdminModerationLogItem,
} from "@comunidade/shared";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { useAuthStore } from "@/lib/stores/authStore";
import type { AdminAuditFilter } from "@/lib/api/admin";
import { useAdminAudit } from "@/lib/hooks/queries/useAdminAudit";
import { dateLabel } from "./AdminPostSummary";

const actions: Record<AdminAuditFilter, string> = {
  all: "Todas as acções",
  approved: "Publicação aprovada",
  rejected: "Publicação rejeitada",
  "admin.promoted": "Administrador promovido",
  "admin.demoted": "Administrador despromovido",
};
const actionValues = Object.keys(actions) as AdminAuditFilter[];

export default function AdminAuditPage() {
  const ownerId = useAuthStore((state) => state.user?.id);
  return ownerId ? <AuditPage key={ownerId} ownerId={ownerId} /> : null;
}

function AuditPage({ ownerId }: { ownerId: string }) {
  const [action, setAction] = useState<AdminAuditFilter>("all");
  const [draft, setDraft] = useState("");
  const [postId, setPostId] = useState<string>();
  const [invalid, setInvalid] = useState(false);
  function applyPostId(value: string) {
    const id = value.trim().toLowerCase();
    if (id && !AdminModerationLogQuery.safeParse({ postId: id }).success) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setDraft(id);
    setPostId(id || undefined);
  }
  return (
    <section className="flex flex-col gap-4 break-words">
      <h1 className="font-serif text-2xl">Auditoria</h1>
      <p>
        Histórico das decisões de moderação e alterações de papel
        administrativo. Consulta exclusivamente de leitura.
      </p>
      <div className="flex flex-col gap-1">
        <label htmlFor="admin-audit-action">Tipo de acção</label>
        <select
          id="admin-audit-action"
          className="border rounded p-2 min-h-11 bg-[color:var(--color-surface)]"
          value={action}
          onChange={(e) => {
            const value = actionValues.find((v) => v === e.target.value);
            if (value) setAction(value);
          }}
        >
          {actionValues.map((value) => (
            <option key={value} value={value}>
              {actions[value]}
            </option>
          ))}
        </select>
      </div>
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          applyPostId(draft);
        }}
      >
        <label className="flex flex-col gap-1">
          Identificador da publicação
          <input
            className="border rounded p-2 min-h-11 bg-[color:var(--color-surface)]"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setInvalid(false);
            }}
            aria-invalid={invalid}
            aria-describedby={invalid ? "audit-id-error" : undefined}
            placeholder="UUID (opcional)"
          />
        </label>
        {invalid && (
          <p id="audit-id-error" role="alert">
            Introduz um UUID válido.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="secondary">
            Aplicar referência
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setAction("all");
              applyPostId("");
            }}
          >
            Limpar filtros
          </Button>
        </div>
      </form>
      {postId && (
        <p className="text-sm break-all">Referência aplicada: {postId}</p>
      )}
      <AuditList
        ownerId={ownerId}
        action={action}
        postId={postId}
        onPost={(id) => {
          setAction("all");
          applyPostId(id);
        }}
      />
    </section>
  );
}

function AuditList({
  ownerId,
  action,
  postId,
  onPost,
}: {
  ownerId: string;
  action: AdminAuditFilter;
  postId: string | undefined;
  onPost: (id: string) => void;
}) {
  const query = useAdminAudit(ownerId, action, postId);
  const entries = [
    ...new Map(
      query.data?.pages
        .flatMap((page) => page.entries)
        .map((entry) => [entry.id, entry] as const) ?? [],
    ).values(),
  ];
  if (query.isPending) return <p role="status">A carregar auditoria…</p>;
  if (query.isError && !query.isFetchNextPageError)
    return (
      <ErrorState
        title="Não foi possível carregar a auditoria"
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status">
          {entries.length}{" "}
          {entries.length === 1 ? "registo carregado" : "registos carregados"} ·
          Mais recentes primeiro
        </p>
        <Button
          variant="secondary"
          disabled={query.isFetching}
          onClick={() => {
            void query.refetch();
          }}
        >
          Actualizar auditoria
        </Button>
      </div>
      <div
        className="admin-list flex flex-col gap-3"
        role="region"
        aria-label="Registos de auditoria"
        tabIndex={0}
      >
        {!entries.length && <Card>Sem registos neste filtro.</Card>}
        <ol className="admin-timeline flex flex-col gap-3">
          {entries.map((entry) => (
            <li key={entry.id}>
              <AuditEntry entry={entry} onPost={onPost} />
            </li>
          ))}
        </ol>
        {query.isFetchNextPageError && (
          <p role="alert">
            Não foi possível carregar mais registos. Tenta novamente.
          </p>
        )}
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

function AuditEntry({
  entry,
  onPost,
}: {
  entry: AdminModerationLogItem;
  onPost: (id: string) => void;
}) {
  const accountAction =
    entry.action === "admin.promoted" || entry.action === "admin.demoted";
  return (
    <Card data-testid="admin-audit-entry" className="flex flex-col gap-2">
      <time dateTime={entry.createdAt}>{dateLabel(entry.createdAt)}</time>
      <h2 className="font-semibold text-lg flex items-center gap-2">
        {entry.action === "approved" ? (
          <CheckCircle aria-hidden className="shrink-0" size={20} />
        ) : entry.action === "rejected" ? (
          <XCircle aria-hidden className="shrink-0" size={20} />
        ) : (
          <ShieldCheck aria-hidden className="shrink-0" size={20} />
        )}
        {actions[entry.action]}
      </h2>
      {accountAction ? (
        <p>Conta: {entry.target?.username ?? "Conta indisponível"}</p>
      ) : (
        <p>{entry.postTitle ?? "Publicação indisponível"}</p>
      )}
      <p>
        Por:{" "}
        {entry.moderator?.username ??
          (accountAction
            ? "Sistema (CLI; operador não registado)"
            : "Sistema ou moderador indisponível")}
      </p>
      <details className="flex flex-col gap-2">
        <summary className="cursor-pointer min-h-11 py-2 underline">
          Ver detalhes
        </summary>
        <p className="whitespace-pre-wrap">
          {entry.reason ?? "Sem nota registada."}
        </p>
        {!accountAction &&
          (entry.postId ? (
            <div className="flex flex-col gap-2">
              <p className="break-all text-sm">Referência: {entry.postId}</p>
              <Button variant="secondary" onClick={() => onPost(entry.postId!)}>
                Ver histórico desta publicação
              </Button>
              {entry.postTitle !== null && (
                <Link
                  className="underline min-h-11 inline-flex items-center"
                  to="/admin/posts/$id"
                  params={{ id: entry.postId }}
                >
                  Consultar publicação
                </Link>
              )}
            </div>
          ) : (
            <p>Referência da publicação indisponível.</p>
          ))}
      </details>
    </Card>
  );
}
