import { createFileRoute, Link } from "@tanstack/react-router";
import { AppLayout } from "@/components/layout/AppLayout";
import { SupportContact } from "@/components/support/SupportContact";
import { SupportFaq } from "@/components/support/SupportFaq";
import { APP_AUTHOR } from "@/lib/constants";

export const Route = createFileRoute("/support")({ component: SupportPage });

function SupportPage() {
  return (
    <AppLayout>
      <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6">
        <header className="flex flex-col gap-2">
          <h1 className="font-serif text-[length:var(--fs-3xl)] text-[color:var(--color-primary)]">
            Suporte
          </h1>
          <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
            Estamos aqui para ajudar-te a utilizar a Comunidade Cristã.
          </p>
        </header>
        <SupportContact />
        <SupportFaq />
        <footer className="flex flex-col gap-3 border-t border-[color:var(--color-border)] py-4 text-[length:var(--fs-sm)]">
          <nav
            aria-label="Informações do projecto"
            className="flex flex-wrap gap-x-4 gap-y-2"
          >
            <Link to="/terms">Termos</Link>
            <Link to="/privacy">Privacidade</Link>
            <Link to="/about">Sobre</Link>
          </nav>
          <p className="text-center text-[color:var(--color-text-muted)]">
            Por {APP_AUTHOR}
          </p>
        </footer>
      </div>
    </AppLayout>
  );
}
