import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Flag, LayoutList, ShieldCheck } from "lucide-react";
import { ProfileHeader } from "@/components/profile/ProfileHeader";
import { StudyProgressCard } from "@/components/profile/StudyProgressCard";
import { AccountSecurityCard } from "@/components/profile/AccountSecurityCard";
import { LogoutSection } from "@/components/profile/LogoutSection";
import { AuthorCredit } from "@/components/layout/AuthorCredit";
import "@/styles/profile.css";
import { useAuth } from "@/lib/hooks/useAuth";

export const Route = createFileRoute("/profile/")({
  component: ProfilePage,
});

function ProfilePage() {
  const { user, isAdmin } = useAuth();
  if (!user) return null;
  return (
    <div className="profile-page mx-auto max-w-2xl xl:max-w-6xl px-4 py-6 flex flex-col gap-4 lg:px-8">
      <h1 className="font-serif text-[length:var(--fs-3xl)] text-[color:var(--color-primary)]">
        Perfil
      </h1>
      <div className="profile-grid">
        <div className="profile-column" data-testid="profile-identity">
          <ProfileHeader
            key={user.id}
            ownerId={user.id}
            username={user.username}
            isAdmin={isAdmin}
          />
          <StudyProgressCard />
        </div>
        <div className="profile-column" data-testid="profile-management">
          <section
            aria-label="Gestão da minha actividade"
            className="flex flex-col gap-2"
          >
            <h2 className="font-semibold">Gestão da minha actividade</h2>
            <Link
              to="/profile/posts"
              className="flex items-center gap-3 min-h-16 p-4 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]"
            >
              <LayoutList aria-hidden size={22} className="shrink-0" />
              <span className="min-w-0 flex-1">
                <strong>As minhas partilhas</strong>
                <span className="block text-sm text-[color:var(--color-text-muted)]">
                  Consulta e gere as tuas publicações
                </span>
              </span>
              <ChevronRight aria-hidden className="shrink-0" />
            </Link>
            <Link
              to="/profile/reports"
              className="flex items-center gap-3 min-h-16 p-4 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]"
            >
              <Flag aria-hidden size={22} className="shrink-0" />
              <span className="min-w-0 flex-1">
                <strong>As minhas denúncias</strong>
                <span className="block text-sm text-[color:var(--color-text-muted)]">
                  Acompanha o estado das tuas denúncias
                </span>
              </span>
              <ChevronRight aria-hidden className="shrink-0" />
            </Link>
          </section>
          <AccountSecurityCard
            key={`security-${user.id}`}
            ownerId={user.id}
            username={user.username}
          />
          {isAdmin && (
            <Link
              to="/admin"
              className="flex items-center gap-3 min-h-16 p-4 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]"
            >
              <ShieldCheck aria-hidden size={22} className="shrink-0" />
              <span className="min-w-0 flex-1">
                <strong>Administração</strong>
                <span className="block text-sm text-[color:var(--color-text-muted)]">
                  Área de moderação e auditoria
                </span>
              </span>
              <ChevronRight aria-hidden className="shrink-0" />
            </Link>
          )}
          <LogoutSection />
        </div>
      </div>
      <p className="text-center text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
        <AuthorCredit />
      </p>
    </div>
  );
}
