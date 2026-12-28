import { createFileRoute, Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { LegalLayout } from "@/components/layout/LegalLayout";
import { CONTACT_EMAIL, GITHUB_URL } from "@/lib/constants";

export const Route = createFileRoute("/about")({
  component: AboutPage,
});

function AboutPage() {
  return (
    <LegalLayout title="Sobre o Projecto">
      <Section title="O que é">
        <p>
          Uma aplicação móvel que permite estudar os ensinamentos de Cristo e
          partilhar entendimentos entre irmãos, mesmo sem ligação à Internet.
        </p>
      </Section>

      <Section title="Porquê">
        <p>
          Porque a comunhão digital pode ser um instrumento de edificação quando
          é feita com sobriedade, sem ruído, sem publicidade, sem recolha de
          dados. E porque as ferramentas existentes não são pensadas para este
          propósito.
        </p>
      </Section>

      <Section title="Para quem">
        <p>
          Cristãos evangélicos de língua portuguesa. Foco no estudo dos
          Evangelhos (Mateus, Marcos, Lucas e João).
        </p>
      </Section>

      <Section title="Princípios">
        <ul className="list-disc pl-5 flex flex-col gap-1">
          <li>
            Funciona, na maioria das situações, mesmo sem ligação à Internet.
          </li>
          <li>
            Privacidade: não pedimos endereço de email nem usamos ferramentas de
            análise ou rastreamento.
          </li>
          <li>Sem publicidade. Sem patrocínios. Sem venda de dados.</li>
          <li>Código aberto, sob licença AGPL-3.0.</li>
          <li>Sem fins lucrativos.</li>
        </ul>
      </Section>

      <Section title="Como surgiu">
        <p className="text-[color:var(--color-text-muted)] italic">
          [Espaço reservado para a história do fundador — 2 a 3 parágrafos. Será
          preenchido antes do lançamento público.]
        </p>
      </Section>

      <Section title="Como é financiado">
        <p>O projecto é sustentado por:</p>
        <ul className="list-disc pl-5 flex flex-col gap-1">
          <li>
            Infraestrutura gratuita dos fornecedores na versão inicial
            (Cloudflare, Render, Neon, Upstash).
          </li>
          <li>
            Contribuições em espécie (registadas em{" "}
            <code>docs/infrastructure.md</code>).
          </li>
          <li>Trabalho voluntário de manutenção do projecto.</li>
        </ul>
        <p className="mt-2">
          Não aceitamos publicidade, patrocínios comerciais nem venda de dados.
          Quando houver necessidade de financiamento recorrente, será via
          plataformas transparentes com um registo público das contribuições.
        </p>
      </Section>

      <Section title="Governação">
        <p>
          O projecto é mantido por Gekko Dreamers. As decisões estruturais ficam
          registadas em registos públicos de decisões de arquitectura (ADRs), no
          repositório. À medida que houver mais pessoas responsáveis pela
          manutenção, a governação evolui para meritocracia.
        </p>
        <p>
          A licença AGPL-3.0 garante que qualquer derivação (fork) do projecto
          permanece aberta e livre — mesmo que o responsável pela manutenção
          original deixe o projecto.
        </p>
      </Section>

      <Section title="Tecnologia">
        <ul className="list-disc pl-5 flex flex-col gap-1">
          <li>Frontend: React + Vite (PWA).</li>
          <li>Backend: Fastify + TypeScript.</li>
          <li>Base de dados: PostgreSQL + Redis.</li>
          <li>Infraestrutura: Cloudflare, Render, Neon, Upstash.</li>
        </ul>
      </Section>

      <Section title="Contacto">
        <p className="flex flex-wrap items-center gap-2">
          <span>Endereço de email:</span>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="inline-flex items-center gap-1"
          >
            {CONTACT_EMAIL}
          </a>
        </p>
        <p className="flex flex-wrap items-center gap-2">
          <span>Código-fonte:</span>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1"
          >
            GitHub
            <ExternalLink size={14} aria-hidden />
          </a>
        </p>
      </Section>

      <div className="pt-4 border-t border-[color:var(--color-border)] text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
        <p>
          Vê também: <Link to="/terms">Termos</Link>,{" "}
          <Link to="/privacy">Privacidade</Link>,{" "}
        </p>
      </div>
    </LegalLayout>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold text-[length:var(--fs-lg)]">{title}</h2>
      <div className="flex flex-col gap-2 text-[length:var(--fs-sm)]">
        {children}
      </div>
    </section>
  );
}
