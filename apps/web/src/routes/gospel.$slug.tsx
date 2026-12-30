import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CommunionFeed } from "@/components/content/CommunionFeed";
import { usePendingPosts } from "@/lib/hooks/usePendingPosts";
import { ArrowLeft, BookOpen } from "lucide-react";
import { RequireAuth } from "@/lib/auth/RequireAuth";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Skeleton } from "@/components/Skeleton";
import { ShareButton } from "@/components/sections/ShareButton";
import { StudyCheckboxes } from "@/components/sections/StudyCheckboxes";
import { isCardNotFound, useCard } from "@/lib/hooks/queries/useCard";
import { useReadState } from "@/lib/hooks/useReadState";
import { useComposerStore } from "@/lib/stores/composerStore";

export const Route = createFileRoute("/gospel/$slug")({
  component: StudyPageGuarded,
});

function StudyPageGuarded() {
  const { slug } = Route.useParams();
  return (
    <RequireAuth>
      <StudyPage key={slug} slug={slug} />
    </RequireAuth>
  );
}

function StudyPage({ slug }: { slug: string }) {
  const { data: card, isLoading, isError, error, refetch } = useCard(slug);
  const notFound = isError && isCardNotFound(error);
  const {
    read,
    understood,
    inReview,
    setRead,
    isLoading: progressLoading,
  } = useReadState(slug);
  const [tab, setTab] = useState<"study" | "community">("study");
  const pending = usePendingPosts().some(
    (p) =>
      p.post.gospelCardSlug === slug &&
      p.post.category === "entendimento" &&
      (p.status === "pending" || p.status === "syncing"),
  );
  const openComposer = useComposerStore((s) => s.open);

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-4">
        <Link
          to="/gospel"
          className="inline-flex items-center gap-1 text-[length:var(--fs-sm)]"
        >
          <ArrowLeft size={16} aria-hidden />
          Voltar
        </Link>

        {isLoading && (
          <>
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-64 w-full" />
          </>
        )}

        {notFound && (
          <EmptyState
            icon={BookOpen}
            title="Ensinamento não encontrado"
            description="Este endereço não corresponde a nenhum ensinamento. Volta à biblioteca para escolher outro."
          />
        )}
        {isError && !notFound && <ErrorState onRetry={() => refetch()} />}

        {card && !notFound && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="font-serif text-[length:var(--fs-3xl)]">
                {card.title}
              </h1>
              <ShareButton target={{ teaching: card.slug }} />
            </div>

            <div
              role="group"
              aria-label="Vista do ensinamento"
              className="grid grid-cols-2 gap-2"
            >
              <button
                type="button"
                aria-pressed={tab === "study"}
                onClick={() => setTab("study")}
                className="min-h-11 rounded border border-[color:var(--color-border)] aria-pressed:bg-[color:var(--color-surface-2)]"
              >
                Ensinamento
              </button>
              <button
                type="button"
                aria-pressed={tab === "community"}
                onClick={() => setTab("community")}
                className="min-h-11 rounded border border-[color:var(--color-border)] aria-pressed:bg-[color:var(--color-surface-2)]"
              >
                Comunhão
              </button>
            </div>
            {tab === "community" ? (
              <CommunionFeed slug={card.slug} title={card.title} />
            ) : (
              <>
                <Card className="flex flex-col gap-4">
                  <section>
                    <h2 className="font-semibold mb-2">Leia os versículos</h2>
                    <div className="text-[length:var(--fs-sm)] space-y-3">
                      {card.otReferences.length > 0 && (
                        <p>
                          <strong>Antigo Testamento:</strong>{" "}
                          {card.otReferences.join("; ")}
                        </p>
                      )}
                      {card.ntReferences.length > 0 && (
                        <p>
                          <strong>Novo Testamento:</strong>{" "}
                          {card.ntReferences.join("; ")}
                        </p>
                      )}
                    </div>
                  </section>

                  <section>
                    <h2 className="font-semibold mb-2">O teu progresso</h2>
                    <StudyCheckboxes
                      disabled={progressLoading}
                      read={read}
                      understood={understood}
                      onReadChange={setRead}
                      pending={pending}
                      inReview={inReview}
                    />
                  </section>
                </Card>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTab("community");
                      openComposer({
                        gospelCardSlug: card.slug,
                        title: card.title,
                      });
                    }}
                    className="inline-flex items-center justify-center h-11 px-5 rounded-[var(--radius-md)] bg-[color:var(--color-primary)] text-[color:var(--color-primary-fg)] font-medium"
                  >
                    Deixar o teu entendimento
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("community")}
                    className="inline-flex items-center justify-center h-11 px-5 rounded-[var(--radius-md)] border border-[color:var(--color-border)] font-medium"
                  >
                    Ler os entendimentos dos irmãos
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}
