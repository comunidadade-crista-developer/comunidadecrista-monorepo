import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { RequireAuth } from '@/lib/auth/RequireAuth';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card } from '@/components/Card';
import { ErrorState } from '@/components/ErrorState';
import { Skeleton } from '@/components/Skeleton';
import { StudyCheckboxes } from '@/components/sections/StudyCheckboxes';
import { useCard } from '@/lib/hooks/queries/useCard';
import { useReadState } from '@/lib/hooks/useReadState';
import { useComposerStore } from '@/lib/stores/composerStore';

export const Route = createFileRoute('/gospel/$slug')({
  component: StudyPageGuarded,
});

function StudyPageGuarded() {
  const { slug } = Route.useParams();
  return (
    <RequireAuth>
      <StudyPage slug={slug} />
    </RequireAuth>
  );
}

function StudyPage({ slug }: { slug: string }) {
  const { data: card, isLoading, isError, refetch } = useCard(slug);
  const { read, understood, setRead, setUnderstood, isLoading: progressLoading } = useReadState(slug);
  const openComposer = useComposerStore((s) => s.open);
  
  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-4">
        <Link to="/gospel" className="inline-flex items-center gap-1 text-[length:var(--fs-sm)]">
          <ArrowLeft size={16} aria-hidden />
          Voltar
        </Link>

        {isLoading && (
          <>
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-64 w-full" />
          </>
        )}

        {isError && <ErrorState onRetry={() => refetch()} />}

        {card && (
          <>
            <h1 className="font-serif text-[length:var(--fs-3xl)]">{card.title}</h1>

            <Card className="flex flex-col gap-4">
              <section>
                <h2 className="font-semibold mb-2">Leia os versículos</h2>
                <div className="text-[length:var(--fs-sm)] space-y-3">
                  {card.otReferences.length > 0 && (
                    <p>
                      <strong>Antigo Testamento:</strong> {card.otReferences.join('; ')}
                    </p>
                  )}
                  {card.ntReferences.length > 0 && (
                    <p>
                      <strong>Novo Testamento:</strong> {card.ntReferences.join('; ')}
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
                  onUnderstoodChange={setUnderstood}
                />
              </section>
            </Card>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() =>
                  openComposer({ gospelCardSlug: card.slug, title: card.title })
                }
                className="inline-flex items-center justify-center h-11 px-5 rounded-[var(--radius-md)] bg-[color:var(--color-primary)] text-[color:var(--color-primary-fg)] font-medium"
              >
                Deixar o teu entendimento
              </button>
              <Link
                to="/explore"
                search={{ gospelCardId: card.slug } as never}
                className="inline-flex items-center justify-center h-11 px-5 rounded-[var(--radius-md)] border border-[color:var(--color-border)] font-medium"
              >
                Ler os entendimentos dos irmãos
              </Link>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}