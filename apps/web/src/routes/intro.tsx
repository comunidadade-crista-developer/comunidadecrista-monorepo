import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { IntroVideo } from "@/components/auth/IntroVideo";
import { markIntroSeen } from "@/lib/hooks/useIntroSeen";
import { useAuth } from "@/lib/hooks/useAuth";

export const Route = createFileRoute("/intro")({
  component: IntroPage,
});

function IntroPage() {
  const navigate = useNavigate();
  const { status } = useAuth();

  const finish = useCallback(() => {
    markIntroSeen();
    navigate({
      to: status === "authenticated" ? "/home" : "/login",
      replace: true,
    });
  }, [navigate, status]);

  return <IntroVideo src="/intro.mp4" onDone={finish} />;
}
