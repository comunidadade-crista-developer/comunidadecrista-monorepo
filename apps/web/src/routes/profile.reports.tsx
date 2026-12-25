import { createFileRoute } from "@tanstack/react-router";
import { ProfileSubpage } from "@/components/profile/ProfileSubpage";
import { MyReportsCard } from "@/components/profile/MyReportsCard";
import { useAuth } from "@/lib/hooks/useAuth";

export const Route = createFileRoute("/profile/reports")({ component: Page });
function Page() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <ProfileSubpage title="As minhas denúncias">
      <MyReportsCard key={user.id} ownerId={user.id} />
    </ProfileSubpage>
  );
}
