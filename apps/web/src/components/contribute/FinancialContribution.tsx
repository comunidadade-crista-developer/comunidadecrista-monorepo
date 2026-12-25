import { Link } from "@tanstack/react-router";
import { Mail } from "lucide-react";
import { CONTACT_EMAIL } from "@/lib/constants";
import { ContributionAccordion } from "./ContributionAccordion";

const contact = (subject: string) =>
  `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;

export function FinancialContribution() {
  return (
    <ContributionAccordion title="Contribuição financeira">
      <p className="text-[length:var(--fs-sm)]">
        Nesta fase, o projecto <strong>não aceita donativos directos</strong>. O
        futuro canal de apoio deverá permitir a consulta pública das
        contribuições e despesas.
      </p>
      <p className="text-[length:var(--fs-sm)]">
        Podes propor apoio em espécie (domínio, infraestrutura ou serviços), ou
        manifestar interesse num futuro canal transparente. Nenhum pagamento é
        efectuado nesta página.
      </p>
      <a
        href={contact("Proposta de apoio em espécie — Comunidade Cristã")}
        className="inline-flex min-h-11 items-center gap-2 underline text-[length:var(--fs-sm)]"
      >
        <Mail size={18} aria-hidden /> Propor apoio em espécie
      </a>
      <a
        href={contact("Interesse em apoiar — Comunidade Cristã")}
        className="inline-flex min-h-11 items-center gap-2 underline text-[length:var(--fs-sm)]"
      >
        <Mail size={18} aria-hidden /> Manifestar interesse em apoiar
      </a>
      <p className="text-[length:var(--fs-sm)]">
        O contacto abre a tua aplicação de email. Não envies dados bancários nem
        credenciais.
      </p>
      <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
        Não aceitamos transferências para contas pessoais em nome do projecto.
        Consulta os{" "}
        <Link to="/terms" className="underline">
          Termos (§10)
        </Link>{" "}
        e{" "}
        <Link to="/about" className="underline">
          Sobre o projecto
        </Link>
        . O acesso à comunidade não depende de qualquer contribuição.
      </p>
    </ContributionAccordion>
  );
}
