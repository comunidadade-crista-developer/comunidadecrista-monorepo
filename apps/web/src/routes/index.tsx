import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/hooks/useAuth";
import { shouldShowIntro } from "@/lib/hooks/useIntroSeen";

export const Route = createFileRoute("/")({
  component: Splash,
});

function Splash() {
  const navigate = useNavigate();
  const { status } = useAuth();
  const [showText, setShowText] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setShowText(true), 100);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (status === "idle" || status === "loading") return;
    const t = setTimeout(async () => {
      const showIntro = await shouldShowIntro();
      if (showIntro) {
        navigate({ to: "/intro" });
      } else {
        navigate({ to: status === "authenticated" ? "/home" : "/login" });
      }
    }, 1000);
    return () => clearTimeout(t);
  }, [status, navigate]);

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-[color:var(--color-bg)] px-4">
      <h1
        className="font-serif text-[length:var(--fs-4xl)] text-[color:var(--color-primary)] text-center overflow-hidden whitespace-nowrap"
        style={{
          borderRight: showText ? "none" : "2px solid var(--color-primary)",
          animation: showText ? "typewriter 1s steps(20) forwards" : undefined,
          width: showText ? "100%" : 0,
        }}
      >
        COMUNIDADE CRISTÃ
      </h1>
      <footer className="absolute bottom-6 text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
        Por Gekko Dreamers
      </footer>
    </main>
  );
}
