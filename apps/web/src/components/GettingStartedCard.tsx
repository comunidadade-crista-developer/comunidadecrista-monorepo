import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { BookOpen, Compass, UserRound, X } from "lucide-react";
import { Card } from "./Card";

const STORAGE_PREFIX = "cc:gettingStartedDismissed:";

function wasDismissed(userId: string): boolean {
  try {
    return localStorage.getItem(`${STORAGE_PREFIX}${userId}`) === "1";
  } catch {
    return false;
  }
}

export function GettingStartedCard({ userId }: { userId: string }) {
  const [visible, setVisible] = useState(() => !wasDismissed(userId));

  function dismiss() {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${userId}`, "1");
    } catch {
      // A orientação continua dispensável mesmo sem armazenamento disponível.
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <Card
      role="region"
      aria-labelledby="getting-started-title"
      className="mb-6 flex flex-col gap-4 border-[color:var(--color-primary)]/30"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-[color:var(--color-primary)]">
            Bem-vindo à Comunidade Cristã
          </p>
          <h2
            id="getting-started-title"
            className="mt-1 font-serif text-[length:var(--fs-xl)] font-semibold"
          >
            Um ponto de partida simples
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-[color:var(--color-text-muted)]">
            Explora ao teu ritmo. Podes começar por qualquer uma destas áreas e
            regressar aqui sempre que precisares.
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dispensar orientação inicial"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] hover:bg-[color:var(--color-surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-primary)]"
        >
          <X size={18} aria-hidden />
        </button>
      </div>

      <ol className="grid gap-3 sm:grid-cols-3">
        <li>
          <Link
            to="/gospel"
            className="flex h-full items-start gap-3 rounded-[var(--radius-md)] border border-[color:var(--color-border)] p-3 hover:bg-[color:var(--color-surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-primary)]"
          >
            <BookOpen
              size={20}
              className="mt-0.5 shrink-0 text-[color:var(--color-primary)]"
              aria-hidden
            />
            <span className="min-w-0">
              <span className="block font-medium">1. Estuda</span>
              <span className="mt-1 block text-sm text-[color:var(--color-text-muted)]">
                Descobre os ensinamentos de Cristo nos Evangelhos.
              </span>
            </span>
          </Link>
        </li>
        <li>
          <Link
            to="/explore"
            className="flex h-full items-start gap-3 rounded-[var(--radius-md)] border border-[color:var(--color-border)] p-3 hover:bg-[color:var(--color-surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-primary)]"
          >
            <Compass
              size={20}
              className="mt-0.5 shrink-0 text-[color:var(--color-primary)]"
              aria-hidden
            />
            <span className="min-w-0">
              <span className="block font-medium">2. Partilha</span>
              <span className="mt-1 block text-sm text-[color:var(--color-text-muted)]">
                Participa na comunhão com respeito e amor.
              </span>
            </span>
          </Link>
        </li>
        <li>
          <Link
            to="/profile"
            className="flex h-full items-start gap-3 rounded-[var(--radius-md)] border border-[color:var(--color-border)] p-3 hover:bg-[color:var(--color-surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-primary)]"
          >
            <UserRound
              size={20}
              className="mt-0.5 shrink-0 text-[color:var(--color-primary)]"
              aria-hidden
            />
            <span className="min-w-0">
              <span className="block font-medium">3. Conhece o teu perfil</span>
              <span className="mt-1 block text-sm text-[color:var(--color-text-muted)]">
                Consulta o teu progresso e gere a tua conta.
              </span>
            </span>
          </Link>
        </li>
      </ol>
      <p className="text-xs text-[color:var(--color-text-muted)]">
        Precisas de ajuda? Encontra respostas e contacto na área de Suporte.
      </p>
    </Card>
  );
}
