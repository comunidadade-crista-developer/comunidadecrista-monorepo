import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, Compass, Heart } from "lucide-react";
import { RequireAuth } from "@/lib/auth/RequireAuth";
import { AppLayout } from "@/components/layout/AppLayout";
import { SectionCard } from "@/components/sections/SectionCard";
import { ExternalVideoCard } from "@/components/sections/ExternalVideoCard";
import { GettingStartedCard } from "@/components/GettingStartedCard";
import { ContinueStudyCard } from "@/components/sections/ContinueStudyCard";
import { useAuth } from "@/lib/hooks/useAuth";

export const Route = createFileRoute("/home")({
  component: HomePageGuarded,
});

function HomePageGuarded() {
  return (
    <RequireAuth>
      <HomePage />
    </RequireAuth>
  );
}

const ctaClass =
  "inline-flex min-h-11 max-w-full items-center justify-center rounded-[var(--radius-md)] bg-[color:var(--color-primary)] px-5 py-2 text-center font-medium text-[color:var(--color-primary-fg)] hover:bg-[color:var(--color-primary-hover)]";

function HomePage() {
  const { user } = useAuth();
  const videoId = import.meta.env.VITE_HOME_VIDEO_ID ?? "";
  const hasVideo = /^[A-Za-z0-9_-]{11}$/.test(videoId);
  return (
    <AppLayout>
      <div className="mx-auto max-w-2xl px-4 py-6 xl:max-w-6xl xl:px-8 xl:py-8">
        <h1 className="sr-only xl:not-sr-only xl:mb-6 xl:font-serif xl:text-[length:var(--fs-3xl)]">
          Início
        </h1>
        {user && (
          <>
            <GettingStartedCard userId={user.id} />
            <ContinueStudyCard />
          </>
        )}
        <div
          className={
            hasVideo
              ? "grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:items-start"
              : "grid gap-6"
          }
        >
          {hasVideo && (
            <ExternalVideoCard
              youtubeId={videoId}
              title="O Que Satanás Fez em Cada Livro da Bíblia"
              description="Descobre como o inimigo actuou em cada livro da Bíblia — corrompendo reis, destruindo famílias, tentando profetas e até enfrentando o próprio Jesus Cristo."
              href={`https://www.youtube.com/watch?v=${videoId}`}
              thumbnailSrc={import.meta.env.VITE_HOME_VIDEO_THUMB || undefined}
            />
          )}
          <div
            className={hasVideo ? "grid gap-6" : "grid gap-6 xl:grid-cols-3"}
          >
            <SectionCard
              title="Ensinamentos de Cristo"
              icon={BookOpen}
              subtitle="Novo Testamento: Mateus, Marcos, Lucas e João"
              description="Partilha o teu entendimento. Edifica-te com o entendimento dos irmãos."
              cta={
                <Link to="/gospel" className={ctaClass}>
                  Deixar o teu entendimento
                </Link>
              }
            />
            <SectionCard
              title="Explorar"
              icon={Compass}
              description="A comunhão dos irmãos para além dos Evangelhos."
              cta={
                <Link to="/explore" className={ctaClass}>
                  Ver a comunhão
                </Link>
              }
            />
            <SectionCard
              title="Apoio"
              icon={Heart}
              description="Apoia-nos a manter esta obra acessível a todos."
              cta={
                <Link to="/contribute" className={ctaClass}>
                  Como contribuir
                </Link>
              }
            />
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
