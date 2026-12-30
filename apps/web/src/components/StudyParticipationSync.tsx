import { useEffect } from "react";
import { fetchStudyParticipation } from "@/lib/api/posts";
import { getActiveOwnerId } from "@/lib/auth/sessionOwner";
import { restoreStudyParticipation } from "@/lib/db/confirmedUnderstanding";
import { useStudyOwner } from "@/lib/hooks/useStudyOwner";

export function StudyParticipationSync() {
  const ownerId = useStudyOwner();
  useEffect(() => {
    if (!ownerId) return;
    const controller = new AbortController();
    let running = false;
    const refresh = async () => {
      if (running || !navigator.onLine || getActiveOwnerId() !== ownerId)
        return;
      running = true;
      const started = Date.now();
      try {
        const { cards } = await fetchStudyParticipation(
          ownerId,
          controller.signal,
        );
        await restoreStudyParticipation(
          ownerId,
          cards,
          started,
          controller.signal,
        );
      } catch {
        // A ausência de rede não apaga o progresso confirmado.
      } finally {
        running = false;
      }
    };
    const trigger = () => {
      void refresh();
    };
    trigger();
    window.addEventListener("online", trigger);
    window.addEventListener("focus", trigger);
    const timer = window.setInterval(() => {
      if (!document.hidden) trigger();
    }, 60_000);
    return () => {
      controller.abort();
      window.removeEventListener("online", trigger);
      window.removeEventListener("focus", trigger);
      window.clearInterval(timer);
    };
  }, [ownerId]);
  return null;
}
