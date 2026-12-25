import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bug,
  Code2,
  Github,
  Globe2,
  HandHeart,
  Mail,
  Megaphone,
  MessageSquare,
  Palette,
  Server,
  TestTube2,
  Users,
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/Card";
import { APP_AUTHOR, CONTACT_EMAIL, GITHUB_URL } from "@/lib/constants";
import {
  ContributionAccordion,
  ContributionItem,
} from "@/components/contribute/ContributionAccordion";
import { FinancialContribution } from "@/components/contribute/FinancialContribution";

export const Route = createFileRoute("/contribute")({
  component: ContributePage,
});

const MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Contribuir — Comunidade Cristã")}`;

function ContributePage() {
  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-6">
        <h1 className="font-serif text-[length:var(--fs-3xl)] text-[color:var(--color-primary)]">
          Contribuir
        </h1>

        <p className="text-[length:var(--fs-sm)] leading-relaxed">
          A melhor forma de contribuir é usar o projecto com responsabilidade,
          partilhar entendimentos e denunciar partilhas que não respeitem as
          regras da comunidade. Nenhuma contribuição financeira é necessária
          para participar.
        </p>

        <Card className="flex flex-col gap-3">
          <h2 className="font-semibold">Código aberto</h2>
          <p className="text-[length:var(--fs-sm)]">
            Consulta o código, as instruções de contribuição e as tarefas
            abertas.
          </p>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 underline"
          >
            <Github size={18} aria-hidden /> Repositório no GitHub
          </a>
          <a
            href={`${GITHUB_URL}/issues`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 underline"
          >
            <Bug size={18} aria-hidden /> Ver issues abertas no GitHub
          </a>
        </Card>

        <section className="flex flex-col gap-3">
          <h2 className="font-semibold text-[length:var(--fs-xl)]">
            Outras formas de contribuir
          </h2>

          <ContributionAccordion title="Contribuição técnica">
            <ContributionItem
              icon={<Code2 size={20} aria-hidden />}
              title="Backend"
              description="Corrigir bugs, adicionar endpoints, melhorar a API."
            />
            <ContributionItem
              icon={<Server size={20} aria-hidden />}
              title="Infra / DevOps"
              description="Melhorar CI/CD, configuração de deploy, observabilidade."
            />
            <ContributionItem
              icon={<TestTube2 size={20} aria-hidden />}
              title="Testes"
              description="Escrever testes unitários ou de integração para cobrir casos não testados."
            />
            <ContributionItem
              icon={<Code2 size={20} aria-hidden />}
              title="Frontend"
              description="Criar componentes, corrigir UI, melhorar acessibilidade."
            />
            <ContributionItem
              icon={<Palette size={20} aria-hidden />}
              title="Design / UX"
              description="Sugestões de interface, revisão de fluxos, criação de assets."
            />
            <ContributionItem
              icon={<MessageSquare size={20} aria-hidden />}
              title="Comunidade"
              description="Responder a issues e orientar novos contribuidores."
            />
            <a
              href={MAILTO}
              className="inline-flex min-h-11 items-center gap-2 underline"
            >
              <Mail size={18} aria-hidden /> Propor contribuição técnica por
              email
            </a>
          </ContributionAccordion>

          <ContributionAccordion title="Contribuição não técnica">
            <ContributionItem
              icon={<Megaphone size={20} aria-hidden />}
              title="Divulgação"
              description="Partilhar com a tua igreja ou comunidade e convidar outros irmãos a conhecer o projecto."
            />
            <ContributionItem
              icon={<Globe2 size={20} aria-hidden />}
              title="Conteúdo curado"
              description="Sugerir vídeos, artigos e recursos que edifiquem — com atribuição e fonte."
            />
            <ContributionItem
              icon={<Users size={20} aria-hidden />}
              title="Comunidade"
              description="Acolher novos utilizadores, reportar comportamentos abusivos."
            />
          </ContributionAccordion>

          <ContributionAccordion title="Sugestões e bugs">
            <p className="text-[length:var(--fs-sm)]">
              Encontraste um erro, uma inconsistência, ou tens uma ideia?
              Envia-nos um email, sem incluir palavras-passe ou códigos de
              recuperação.
            </p>
            <a
              href={MAILTO}
              className="mt-2 inline-flex items-center gap-2 min-h-11 px-4 rounded-[var(--radius-md)] bg-[color:var(--color-primary)] text-[color:var(--color-primary-fg)] font-medium text-[length:var(--fs-sm)]"
            >
              <Bug size={16} aria-hidden />
              Enviar email
            </a>
          </ContributionAccordion>

          <FinancialContribution />
        </section>

        <Card className="text-[length:var(--fs-sm)] flex items-start gap-3">
          <HandHeart
            size={20}
            className="text-[color:var(--color-primary)] shrink-0 mt-0.5"
            aria-hidden
          />
          <p>
            Obrigado pelo interesse. Cada contribuição — técnica, não-técnica ou
            apenas o uso cuidadoso da aplicação — ajuda a manter esta obra
            acessível a todos.
          </p>
        </Card>
        <footer className="flex flex-col gap-3 border-t border-[color:var(--color-border)] py-4 text-[length:var(--fs-sm)]">
          <nav
            aria-label="Informações do projecto"
            className="flex flex-wrap gap-x-4 gap-y-2"
          >
            <Link to="/terms">Termos</Link>
            <Link to="/privacy">Privacidade</Link>
            <Link to="/about">Sobre</Link>
            <Link to="/support">Suporte</Link>
          </nav>
          <p className="text-center text-[color:var(--color-text-muted)]">
            Por {APP_AUTHOR}
          </p>
        </footer>
      </div>
    </AppLayout>
  );
}
