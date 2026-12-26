import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/hooks/useAuth";
import { AuthorCredit } from "@/components/layout/AuthorCredit";
import { shouldShowIntro } from "@/lib/hooks/useIntroSeen";

export const Route = createFileRoute("/")({
  component: Splash,
});

function Splash() {
  const navigate = useNavigate();
  const { status } = useAuth();
  useEffect(() => {
    if (status === "idle" || status === "loading") return;
    let cancelled = false;
    const t = setTimeout(async () => {
      const showIntro = status !== "authenticated" && (await shouldShowIntro());
      if (cancelled) return;
      if (showIntro) {
        navigate({ to: "/intro" });
      } else {
        navigate({ to: status === "authenticated" ? "/home" : "/login" });
      }
    }, 1000);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [status, navigate]);

  return (
    <main className="auth-layout flex flex-col items-center justify-center bg-[color:var(--color-bg)] px-4">
      <h1 className="font-serif text-[length:var(--fs-4xl)] text-[color:var(--color-primary)] text-center break-words max-w-full animate-fade-in">
        COMUNIDADE CRISTÃ
      </h1>
      <footer className="absolute bottom-6 text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
        <AuthorCredit />
      </footer>
    </main>
  );
}
