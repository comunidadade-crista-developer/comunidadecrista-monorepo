import { createFileRoute } from "@tanstack/react-router";
import { ProfileSubpage } from "@/components/profile/ProfileSubpage";
import { MyPostsCard } from "@/components/profile/MyPostsCard";
import { useAuth } from "@/lib/hooks/useAuth";

export const Route = createFileRoute("/profile/posts")({ component: Page });
function Page() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <ProfileSubpage title="As minhas partilhas">
      <MyPostsCard key={user.id} ownerId={user.id} />
    </ProfileSubpage>
  );
}
