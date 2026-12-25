import { getActiveOwnerId } from "@/lib/auth/sessionOwner";
import { useAuthStore } from "@/lib/stores/authStore";

export function useStudyOwner(): string | null {
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const status = useAuthStore((s) => s.status);
  return status === "authenticated" && getActiveOwnerId() === userId
    ? userId
    : null;
}
