import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Card } from "@/components/Card";
import { ErrorState } from "@/components/ErrorState";
import { ApiError } from "@/lib/api/client";
import { useAuthStore } from "@/lib/stores/authStore";
import { useAdminPost } from "@/lib/hooks/queries/useAdminReview";
import { AdminDecisionPanel } from "./AdminDecisionPanel";
import {
  AdminStatus,
  categoryLabels,
  dateLabel,
  reportLabels,
  ReportCounts,
  ReviewSignals,
} from "./AdminPostSummary";

const reportStatus = {
  open: "Em análise",
  resolved_kept: "Publicação mantida",
  resolved_removed: "Publicação removida",
  withdrawn: "Retirada",
};
const severities = { basic: "Básica", medium: "Média", high: "Alta" };
const actions = {
  approved: "Aprovação",
  rejected: "Rejeição",
  "admin.promoted": "Promoção",
  "admin.demoted": "Despromoção",
};

export default function AdminPostPage({ id }: { id: string }) {
  const ownerId = useAuthStore((state) => state.user?.id);
  return (
    <section className="flex flex-col gap-4 break-words">
      <Link
        to="/admin/review"
        className="inline-flex items-center gap-2 min-h-11 underline self-start"
      >
        <ArrowLeft size={18} aria-hidden />
        Voltar à fila de revisão
      </Link>
      <Link
        to="/admin/reports"
        className="inline-flex items-center gap-2 min-h-11 underline self-start"
      >
        Voltar às denúncias
      </Link>
      <h1 className="font-serif text-2xl">Detalhe da publicação</h1>
      {ownerId && <PostDetail key={id} ownerId={ownerId} id={id} />}
    </section>
  );
}

function PostDetail({ ownerId, id }: { ownerId: string; id: string }) {
  const query = useAdminPost(ownerId, id);
  if (query.isPending) return <p role="status">A carregar publicação…</p>;
  if (query.isError) {
    const missing =
      query.error instanceof ApiError &&
      [400, 404].includes(query.error.status);
    return (
      <ErrorState
        title={
          missing
            ? "Publicação indisponível"
            : "Não foi possível carregar a publicação"
        }
        description={
          missing
            ? "A referência é inválida ou a publicação já não existe."
            : "Tenta novamente."
        }
        {...(!missing
          ? {
              onRetry: () => {
                void query.refetch();
              },
            }
          : {})}
      />
    );
  }
  const { post, reports, moderation } = query.data;
  return (
    <div className="admin-detail-grid">
      <div className="admin-evidence flex flex-col gap-4">
        <Card className="flex flex-col gap-3" data-testid="admin-post-detail">
          <div className="flex flex-wrap gap-2 items-center">
            <AdminStatus status={post.status} />
            <time dateTime={post.createdAt}>{dateLabel(post.createdAt)}</time>
          </div>
          <h2 className="text-xl font-semibold">{post.title}</h2>
          <p>
            Por {post.author?.username ?? "[removido]"} ·{" "}
            {categoryLabels[post.category]}
          </p>
          {post.gospelCardSlug && (
            <p>
              Ensinamento associado:{" "}
              <Link
                to="/gospel/$slug"
                params={{ slug: post.gospelCardSlug }}
                className="underline"
              >
                {post.gospelCardSlug}
              </Link>
            </p>
          )}
          <p className="whitespace-pre-wrap" data-testid="admin-post-content">
            {post.content}
          </p>
          <ReviewSignals flags={post.reviewFlags} />
          <ReportCounts
            counts={post.reportsByCategory}
            total={post.reportsCount}
          />
          <p>
            {post.likesCount} Amém
            {post.publishedAt
              ? ` · Publicado em ${dateLabel(post.publishedAt)}`
              : ""}
          </p>
        </Card>
        <section className="flex flex-col gap-2">
          <h2 className="font-semibold text-lg">
            Denúncias associadas ({reports.length})
          </h2>
          {reports.length === 0 && <p>Nenhuma denúncia associada.</p>}
          {reports.map((report) => (
            <Card
              key={report.id}
              className="flex flex-col gap-1"
              data-testid="admin-report-detail"
            >
              <strong>{reportLabels[report.category]}</strong>
              <p>
                {reportStatus[report.status]} · Gravidade:{" "}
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
            </Card>
          ))}
        </section>
        <section className="flex flex-col gap-2">
          <h2 className="font-semibold text-lg">Decisões anteriores</h2>
          {moderation.length === 0 && <p>Sem decisões registadas.</p>}
          {moderation.map((entry) => (
            <Card key={entry.id} className="flex flex-col gap-1">
              <strong>{actions[entry.action]}</strong>
              <p>
                Por{" "}
                {entry.moderator?.username ?? "Sistema ou moderador removido"} ·{" "}
                {dateLabel(entry.createdAt)}
              </p>
              {entry.reason && (
                <p className="whitespace-pre-wrap">{entry.reason}</p>
              )}
            </Card>
          ))}
        </section>
      </div>
      <div className="admin-decision">
        <AdminDecisionPanel
          ownerId={ownerId}
          id={id}
          title={post.title}
          status={post.status}
          refreshing={query.isFetching}
        />
      </div>
    </div>
  );
}
