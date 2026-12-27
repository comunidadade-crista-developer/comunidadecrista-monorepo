import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { APP_NAME, CONTACT_EMAIL } from "@/lib/constants";
import { AuthorCredit } from "./AuthorCredit";

export interface LegalLayoutProps {
  title: string;
  subtitle?: string;
  lastUpdated?: string;
  children: ReactNode;
}

export function LegalLayout({
  title,
  subtitle,
  lastUpdated,
  children,
}: LegalLayoutProps) {
  return (
    <div className="min-h-screen bg-[color:var(--color-bg)]">
      <header
        className="sticky top-0 z-30 flex items-center gap-3 h-[var(--header-h)] px-4 border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)]/95 backdrop-blur"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <Link
          to="/home"
          aria-label="Voltar"
          className="inline-flex items-center justify-center w-9 h-9 rounded-[var(--radius-md)] hover:bg-[color:var(--color-surface-2)]"
        >
          <ArrowLeft size={18} aria-hidden />
        </Link>
        <span className="font-medium text-[length:var(--fs-base)] truncate">
          {APP_NAME}
        </span>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8">
        <article className="flex flex-col gap-6">
          <header className="flex flex-col gap-1 border-b border-[color:var(--color-border)] pb-4">
            <h1 className="font-serif text-[length:var(--fs-3xl)] text-[color:var(--color-primary)]">
              {title}
            </h1>
            {subtitle && (
              <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
                {subtitle}
              </p>
            )}
            {lastUpdated && (
              <p className="text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
                Última atualização: {lastUpdated}
              </p>
            )}
          </header>

          <div className="flex flex-col gap-6 text-[length:var(--fs-base)] leading-relaxed">
            {children}
          </div>
        </article>
      </main>

      <footer className="border-t border-[color:var(--color-border)] mt-8">
        <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-3 text-[length:var(--fs-sm)]">
          <nav
            className="flex flex-wrap gap-x-4 gap-y-2"
            aria-label="Navegação legal"
          >
            <Link to="/terms">Termos</Link>
            <Link to="/privacy">Privacidade</Link>
            <Link to="/about">Sobre</Link>
            <a href={`mailto:${CONTACT_EMAIL}`}>Contacto</a>
          </nav>
          <p className="text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
            {APP_NAME} — <AuthorCredit />
          </p>
        </div>
      </footer>
    </div>
  );
}

export function LegalSection({
  number,
  title,
  children,
}: {
  number: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold text-[length:var(--fs-lg)]">
        {number}. {title}
      </h2>
      <div className="flex flex-col gap-2 pl-1 text-[length:var(--fs-sm)] text-[color:var(--color-text)]">
        {children}
      </div>
    </section>
  );
}
