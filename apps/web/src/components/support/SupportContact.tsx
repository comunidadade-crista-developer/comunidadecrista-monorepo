import { Link } from "@tanstack/react-router";
import { ChevronRight, HandHeart, Mail } from "lucide-react";
import { Card } from "@/components/Card";
import { CONTACT_EMAIL } from "@/lib/constants";

const mailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Suporte — Comunidade Cristã")}`;

export function SupportContact({
  accessOnly = false,
}: {
  accessOnly?: boolean;
}) {
  return (
    <section
      aria-label={accessOnly ? "Contacto" : "Contacto e contribuição"}
      className="flex flex-col gap-3"
    >
      <Card className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 font-semibold text-[length:var(--fs-lg)]">
          <Mail
            size={22}
            aria-hidden
            className="text-[color:var(--color-primary)]"
          />{" "}
          Fala connosco
        </h2>
        <p className="text-[length:var(--fs-sm)] leading-relaxed">
          {accessOnly
            ? "Tens dificuldades em entrar na tua conta? Escreve-nos."
            : "Tens uma dúvida, encontraste um problema ou precisas de esclarecimentos sobre a moderação? Escreve-nos."}
        </p>
        <a
          href={mailto}
          className="break-all underline text-[length:var(--fs-sm)]"
        >
          {CONTACT_EMAIL}
        </a>
        <a
          href={mailto}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[color:var(--color-primary)] px-4 font-medium text-[color:var(--color-primary-fg)]"
        >
          <Mail size={18} aria-hidden /> Enviar email
        </a>
        <p className="text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
          Abre a tua aplicação de email. O envio depende dessa aplicação e de
          ligação à internet. Nunca envies palavras-passe, códigos de
          recuperação ou respostas de segurança.
        </p>
      </Card>
      {!accessOnly && (
        <Link
          to="/contribute"
          className="flex min-h-16 items-center gap-3 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
        >
          <HandHeart
            size={24}
            aria-hidden
            className="shrink-0 text-[color:var(--color-primary)]"
          />
          <span className="flex-1">
            <strong>Ajuda a contribuir com o projecto</strong>
            <span className="block text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
              Descobre outras formas de ajudar.
            </span>
          </span>
          <ChevronRight size={20} aria-hidden className="shrink-0" />
        </Link>
      )}
    </section>
  );
}
