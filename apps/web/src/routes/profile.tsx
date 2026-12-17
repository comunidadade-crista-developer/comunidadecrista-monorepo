import { createFileRoute } from '@tanstack/react-router';
import { AppLayout } from '@/components/layout/AppLayout';
import { MyPostsCard } from '@/components/profile/MyPostsCard';
import { ProfileHeader } from '@/components/profile/ProfileHeader';
import { StudyProgressCard } from '@/components/profile/StudyProgressCard';
import { AccountSecurityCard } from '@/components/profile/AccountSecurityCard';
import { LogoutSection } from '@/components/profile/LogoutSection';
import { RequireAuth } from '@/lib/auth/RequireAuth';
import { useAuth } from '@/lib/hooks/useAuth';

export const Route = createFileRoute('/profile')({
  component: () => <RequireAuth><ProfilePage /></RequireAuth>,
});

function ProfilePage() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-4">
        <h1 className="font-serif text-[length:var(--fs-3xl)] text-[color:var(--color-primary)]">Perfil</h1>
        <ProfileHeader key={user.id} ownerId={user.id} username={user.username} />
        <StudyProgressCard />
        <MyPostsCard key={user.id} ownerId={user.id} />
        <AccountSecurityCard key={`security-${user.id}`} ownerId={user.id} username={user.username} />
        <LogoutSection />
        <p className="text-center text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">Por Gekko Dreamers</p>
      </div>
    </AppLayout>
  );
}
