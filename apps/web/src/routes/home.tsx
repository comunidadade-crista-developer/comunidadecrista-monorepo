import { createFileRoute, Link } from '@tanstack/react-router';
import { RequireAuth } from '@/lib/auth/RequireAuth';
import { AppLayout } from '@/components/layout/AppLayout';
import { SectionCard } from '@/components/sections/SectionCard';
import { ExternalVideoCard } from '@/components/sections/ExternalVideoCard';

export const Route = createFileRoute('/home')({
  component: HomePageGuarded,
});

function HomePageGuarded() {
  return (
    <RequireAuth>
      <HomePage />
    </RequireAuth>
  );
}

function HomePage() {
  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-6">
        <ExternalVideoCard
          youtubeId={import.meta.env.VITE_HOME_VIDEO_ID }
          title="O Que Satanás Fez em Cada Livro da Bíblia"
          description="Neste vídeo, você vai descobrir como o inimigo atuou em cada livro da Bíblia — corrompendo reis, destruindo famílias, tentando profetas e até enfrentando o próprio Jesus Cristo."
          href={`https://www.youtube.com/watch?v=${
            import.meta.env.VITE_HOME_VIDEO_ID
          }`}
          thumbnailSrc={import.meta.env.VITE_HOME_VIDEO_THUMB || undefined}
         />

        <SectionCard
          title="Ensinamentos de Cristo"
          subtitle="Novo Testamento: Mateus, Marcos, Lucas e João"
          description="Partilha o teu entendimento. Edifica-te com o entendimento dos irmãos."
          cta={
            <Link
              to="/gospel"
              className="inline-flex items-center justify-center h-11 px-5 rounded-[var(--radius-md)] bg-[color:var(--color-primary)] text-[color:var(--color-primary-fg)] font-medium hover:bg-[color:var(--color-primary-hover)]"
            >
              Deixar o teu entendimento
            </Link>
          }
        />

        <SectionCard
          title="Explorar"
          description="A comunhão dos irmãos para além dos Evangelhos."
          cta={
            <Link
              to="/explore"
              className="inline-flex items-center justify-center h-11 px-5 rounded-[var(--radius-md)] bg-[color:var(--color-primary)] text-[color:var(--color-primary-fg)] font-medium hover:bg-[color:var(--color-primary-hover)]"
            >
              Ver a comunhão
            </Link>
          }
        />

        <SectionCard
          title="Apoio"
          description="Apoia-nos a manter esta obra acessível a todos."
          cta={
            <Link
              to="/contribute"
              className="inline-flex items-center justify-center h-11 px-5 rounded-[var(--radius-md)] bg-[color:var(--color-primary)] text-[color:var(--color-primary-fg)] font-medium hover:bg-[color:var(--color-primary-hover)]"
            >
              Como contribuir
            </Link>
          }
        />
      </div>
    </AppLayout>
  );
}