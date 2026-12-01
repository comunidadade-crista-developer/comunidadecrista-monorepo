import { createFileRoute } from '@tanstack/react-router';
import {
  Bug,
  ChevronDown,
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
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card } from '@/components/Card';
import { CONTACT_EMAIL, GITHUB_URL } from '@/lib/constants';

export const Route = createFileRoute('/contribute')({
  component: ContributePage,
});

const MAILTO = `mailto:${CONTACT_EMAIL}?subject=Contribuir%20—%20Comunidade%20Crist%C3%A3`;

function ContributePage() {
  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-6">
        <h1 className="font-serif text-[length:var(--fs-3xl)] text-[color:var(--color-primary)]">
          Contribuir
        </h1>

        <p className="text-[length:var(--fs-sm)] leading-relaxed">
          A melhor forma de contribuir é usar o projeto da forma correta e ajudar a
          denunciar partilhas que não estão alinhadas com a nossa doutrina.
        </p>

        <section className="flex flex-col gap-3">
          <h2 className="font-semibold text-[length:var(--fs-xl)]">Outras formas de contribuir</h2>

          <Accordion title="Contribuição Técnica" defaultOpen>
            <AccordionItem
              icon={<Code2 size={20} aria-hidden />}
              title="Backend"
              description="Corrigir bugs, adicionar endpoints, melhorar a API."
            />
            <AccordionItem
              icon={<Server size={20} aria-hidden />}
              title="Infra / DevOps"
              description="Melhorar CI/CD, configuração de deploy, observabilidade."
            />
            <AccordionItem
              icon={<TestTube2 size={20} aria-hidden />}
              title="Testes"
              description="Escrever testes unitários ou de integração para cobrir casos não testados."
            />
            <AccordionItem
              icon={<Code2 size={20} aria-hidden />}
              title="Frontend"
              description="Criar componentes, corrigir UI, melhorar acessibilidade."
            />
            <AccordionItem
              icon={<Palette size={20} aria-hidden />}
              title="Design / UX"
              description="Sugestões de interface, revisão de fluxos, criação de assets."
            />
            <AccordionItem
              icon={<MessageSquare size={20} aria-hidden />}
              title="Comunidade"
              description="Responder a issues, mentorar novos contribuidores."
            />
            <div className="pt-2">
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-[length:var(--fs-sm)] font-medium"
              >
                <Github size={16} aria-hidden />
                Ver issues abertas no GitHub
              </a>
            </div>
          </Accordion>

          <Accordion title="Contribuição Não-Técnica">
            <AccordionItem
              icon={<Megaphone size={20} aria-hidden />}
              title="Divulgação"
              description="Partilhar com a tua igreja ou comunidade — o maior obstáculo agora é encontrar utilizadores reais."
            />
            <AccordionItem
              icon={<Globe2 size={20} aria-hidden />}
              title="Conteúdo curado"
              description="Sugerir vídeos, artigos e recursos que edifiquem — com atribuição e fonte."
            />
            <AccordionItem
              icon={<Users size={20} aria-hidden />}
              title="Comunidade"
              description="Acolher novos utilizadores, reportar comportamentos abusivos."
            />
          </Accordion>

          <Accordion title="Sugestões e bugs">
            <p className="text-[length:var(--fs-sm)]">
              Encontraste um erro, uma inconsistência, ou tens uma ideia? Envia-nos um
              email. Lemos tudo.
            </p>
            <a
              href={MAILTO}
              className="mt-2 inline-flex items-center gap-2 h-10 px-4 rounded-[var(--radius-md)] bg-[color:var(--color-primary)] text-[color:var(--color-primary-fg)] font-medium text-[length:var(--fs-sm)]"
            >
              <Bug size={16} aria-hidden />
              Enviar email
            </a>
          </Accordion>

          <Accordion title="Contribuição Financeira">
            <p className="text-[length:var(--fs-sm)]">
              Nesta fase, o projeto <strong>não aceita donativos directos</strong>.
              Estamos a preparar um canal transparente (GitHub Sponsors / Open Collective).
            </p>
            <ul className="list-disc pl-5 mt-2 flex flex-col gap-1 text-[length:var(--fs-sm)]">
              <li>
                <strong>Apoio em espécie</strong> (infraestrutura, domínio, serviços):
                envia email e registamos publicamente.
              </li>
              <li>
                <strong>Registar interesse</strong>: envia email — avisamos quando o canal
                abrir.
              </li>
              <li>
                <strong>Alternativa imediata</strong>: usa a aplicação, partilha com a tua
                igreja, reporta bugs. Vale mais do que dinheiro neste momento.
              </li>
            </ul>
            <p className="mt-3 text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
              Não aceitamos transferências para contas pessoais em nome do projeto. Ver{' '}
              <a href="/terms" className="underline">
                Termos §10
              </a>
              .
            </p>
            <a
              href={MAILTO}
              className="mt-3 inline-flex items-center gap-2 h-10 px-4 rounded-[var(--radius-md)] border border-[color:var(--color-border)] font-medium text-[length:var(--fs-sm)]"
            >
              <Mail size={16} aria-hidden />
              Enviar email
            </a>
          </Accordion>
        </section>

        <Card className="text-[length:var(--fs-sm)] flex items-start gap-3">
          <HandHeart size={20} className="text-[color:var(--color-primary)] shrink-0 mt-0.5" aria-hidden />
          <p>
            Obrigado pelo interesse. Cada contribuição — técnica, não-técnica ou apenas o
            uso cuidadoso da aplicação — ajuda a manter esta obra acessível a todos.
          </p>
        </Card>
      </div>
    </AppLayout>
  );
}

function Accordion({
  title,
  children,
  defaultOpen,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details
      open={defaultOpen}
      className="group border border-[color:var(--color-border)] rounded-[var(--radius-lg)] bg-[color:var(--color-surface)]"
    >
      <summary className="cursor-pointer list-none px-4 py-3 flex items-center justify-between gap-2">
        <span className="font-semibold text-[length:var(--fs-base)]">{title}</span>
        <ChevronDown
          size={18}
          className="shrink-0 transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="px-4 pb-4 flex flex-col gap-3">{children}</div>
    </details>
  );
}

function AccordionItem({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="shrink-0 w-9 h-9 inline-flex items-center justify-center rounded-full bg-[color:var(--color-surface-2)] text-[color:var(--color-primary)]">
        {icon}
      </div>
      <div className="flex flex-col min-w-0">
        <span className="font-medium text-[length:var(--fs-sm)]">{title}</span>
        <span className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
          {description}
        </span>
      </div>
    </div>
  );
}