import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { SupportContact } from "@/components/support/SupportContact";
import { SupportFaq } from "@/components/support/SupportFaq";

export const Route = createFileRoute("/auth-help")({ component: AuthHelpPage });

function AuthHelpPage() {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <AuthLayout>
      <header className="flex flex-col gap-2">
        <h2
          ref={heading}
          tabIndex={-1}
          className="font-serif text-[length:var(--fs-2xl)]"
        >
          Ajuda no acesso
        </h2>
        <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
          Estamos aqui para te ajudar a voltar à comunidade. Confirma que tens
          ligação à Internet e que introduziste correctamente o nome de
          utilizador e a palavra-passe.
        </p>
      </header>
      <Link
        to="/recover"
        className="flex min-h-11 items-center justify-center rounded-[var(--radius-md)] bg-[color:var(--color-primary)] px-4 font-medium text-[color:var(--color-primary-fg)]"
      >
        Recuperar a conta
      </Link>
      <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
        Esqueceste-te do nome de utilizador? Escolhe essa opção na recuperação
        da conta e utiliza o teu código.
      </p>
      <SupportFaq accessOnly />
      <SupportContact accessOnly />
      <Link
        to="/login"
        className="flex min-h-11 items-center justify-center text-[length:var(--fs-sm)]"
      >
        Voltar ao início de sessão
      </Link>
    </AuthLayout>
  );
}
