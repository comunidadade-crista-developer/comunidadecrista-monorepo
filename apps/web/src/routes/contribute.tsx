import { createFileRoute } from "@tanstack/react-router";
import {
  Bug,
  Code2,
  Facebook,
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
import { ProjectFooter } from "@/components/layout/ProjectFooter";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/Card";
import { CONTACT_EMAIL, FACEBOOK_URL, GITHUB_URL } from "@/lib/constants";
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
      <div className="contribute-page max-w-2xl mx-auto px-4 py-6 flex flex-col gap-6 xl:max-w-6xl xl:px-8 xl:py-8">
        <h1 className="font-serif text-[length:var(--fs-3xl)] text-[color:var(--color-primary)]">
          Contribuir
        </h1>

        <p className="max-w-3xl text-[length:var(--fs-sm)] leading-relaxed">
          A melhor forma de contribuir é usar o projecto com responsabilidade,
          partilhar entendimentos e denunciar partilhas que não respeitem as
          regras da comunidade. Nenhuma contribuição financeira é necessária
          para participar.
        </p>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] xl:items-start">
          <Card className="flex flex-col gap-3">
            <h2 className="font-semibold text-[length:var(--fs-xl)]">
              Código aberto
            </h2>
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
                title="Conteúdo seleccionado"
                description="Sugerir vídeos, artigos e recursos que edifiquem — com atribuição e fonte."
              />
              <ContributionItem
                icon={<Users size={20} aria-hidden />}
                title="Comunidade"
                description="Acolher novos utilizadores, reportar comportamentos abusivos."
              />
              {FACEBOOK_URL && (
                <a
                  href={FACEBOOK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 underline"
                >
                  <Facebook size={20} aria-hidden className="shrink-0" />
                  Acompanha o projecto no Facebook (abre num novo separador)
                </a>
              )}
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
        </div>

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
        <ProjectFooter contribution />
      </div>
    </AppLayout>
  );
}
