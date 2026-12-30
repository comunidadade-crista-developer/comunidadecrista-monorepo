import { ClipboardCheck } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { useAuthStore } from "@/lib/stores/authStore";
import { useAdminReview } from "@/lib/hooks/queries/useAdminReview";
import {
  AdminStatus,
  categoryLabels,
  dateLabel,
  ReportCounts,
  ReviewSignals,
} from "./AdminPostSummary";

export default function AdminReviewPage() {
  const ownerId = useAuthStore((state) => state.user?.id);
  return ownerId ? <ReviewList ownerId={ownerId} /> : null;
}

function ReviewList({ ownerId }: { ownerId: string }) {
  const query = useAdminReview(ownerId);
  const posts = [
    ...new Map(
      query.data?.pages
        .flatMap((page) => page.posts)
        .map((post) => [post.id, post] as const) ?? [],
    ).values(),
  ];
  return (
    <section className="flex flex-col gap-4">
      <h1 className="font-serif text-2xl">Fila de revisão</h1>
      <p>
        Publicações em revisão, da mais antiga à mais recente. Os sinais e
        denúncias ajudam a análise, mas não substituem a avaliação do conteúdo.
      </p>
      {query.isPending ? (
        <p role="status">A carregar publicações…</p>
      ) : query.isError ? (
        <ErrorState
          title="Não foi possível carregar a fila"
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p role="status">
              {posts.length}{" "}
              {posts.length === 1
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
              Actualizar fila
            </Button>
          </div>
          <div
            className="admin-list flex flex-col gap-3"
            role="region"
            aria-label="Publicações em revisão"
            tabIndex={0}
          >
            {posts.length === 0 && (
              <Card className="flex flex-col items-center gap-3 py-10 text-center">
                <ClipboardCheck
                  aria-hidden
                  size={32}
                  className="text-[color:var(--color-primary)]"
                />
                <strong>Fila de revisão vazia</strong>
                <p>Não existem publicações em revisão nesta consulta.</p>
              </Card>
            )}
            {posts.map((post) => (
              <Card
                key={post.id}
                data-testid="admin-review-post"
                className="flex flex-col gap-3 break-words"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <AdminStatus status={post.status} />
                  <time dateTime={post.createdAt} className="text-sm">
                    {dateLabel(post.createdAt)}
                  </time>
                </div>
                <h2 className="font-semibold text-lg">
                  <Link
                    className="underline"
                    to="/admin/posts/$id"
                    params={{ id: post.id }}
                  >
                    {post.title}
                  </Link>
                </h2>
                <p className="text-sm">
                  Por {post.author?.username ?? "[removido]"} ·{" "}
                  {categoryLabels[post.category]}
                </p>
                <p className="whitespace-pre-wrap">{post.excerpt}</p>
                <ReviewSignals flags={post.reviewFlags} />
                <ReportCounts
                  counts={post.reportsByCategory}
                  total={post.reportsCount}
                />
                <Link
                  className="underline min-h-11 inline-flex items-center self-start"
                  to="/admin/posts/$id"
                  params={{ id: post.id }}
                >
                  Analisar publicação
                  <span className="sr-only">: {post.title}</span>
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
      )}
    </section>
  );
}
