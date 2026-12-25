import { createFileRoute } from "@tanstack/react-router";
import { Inbox } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Dialog } from "@/components/Dialog";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Input } from "@/components/Input";
import { Skeleton } from "@/components/Skeleton";
import { Spinner } from "@/components/Spinner";
import { Textarea } from "@/components/Textarea";
import { useToast } from "@/components/Toast";
import { Tooltip } from "@/components/Tooltip";
import { StudyCheckboxes } from "@/components/sections/StudyCheckboxes";
import { GospelCard } from "@/components/sections/GospelCard";
import { SectionCard } from "@/components/sections/SectionCard";
import { ExternalVideoCard } from "@/components/sections/ExternalVideoCard";
import { PostCard } from "@/components/sections/PostCard";
import { useState as useReactState } from "react";

export const Route = createFileRoute("/dev")({
  component: DevPage,
});

function DevPage() {
  const toast = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [read, setRead] = useReactState(false);

  return (
    <main className="p-6 max-w-4xl mx-auto flex flex-col gap-8">
      <h1 className="font-serif text-[length:var(--fs-3xl)] text-[color:var(--color-primary)]">
        Componentes base
      </h1>

      <Section title="Button">
        <div className="flex flex-wrap gap-2">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Section>

      <Section title="Input / Textarea">
        <div className="grid gap-3 max-w-md">
          <Input label="Nome" placeholder="João Silva" />
          <Input label="Com erro" error="Campo obrigatório" />
          <Textarea label="Mensagem" hint="Máximo 5000 caracteres" />
        </div>
      </Section>

      <Section title="Avatar">
        <div className="flex items-center gap-3">
          <Avatar username="João Silva" size="sm" />
          <Avatar username="Maria" size="md" />
          <Avatar username="Gekko Dreamers" size="lg" />
          <Avatar username="Comunidade Cristã" size="xl" />
        </div>
      </Section>

      <Section title="Badge">
        <div className="flex flex-wrap gap-2">
          <Badge tone="neutral">Neutro</Badge>
          <Badge tone="primary">Primary</Badge>
          <Badge tone="success">Publicado</Badge>
          <Badge tone="warning">Aguardando</Badge>
          <Badge tone="danger">Rejeitado</Badge>
          <Badge tone="info">Info</Badge>
        </div>
      </Section>

      <Section title="Card">
        <div className="grid gap-3 md:grid-cols-2">
          <Card>Card simples</Card>
          <Card interactive>Card interactivo (hover)</Card>
        </div>
      </Section>

      <Section title="Loading / Skeleton">
        <div className="flex items-center gap-3">
          <Spinner />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-10 w-10 rounded-full" />
        </div>
      </Section>

      <Section title="Empty / Error">
        <div className="grid gap-6 md:grid-cols-2">
          <EmptyState
            icon={Inbox}
            title="Ainda sem partilhas"
            description="Sê o primeiro."
          />
          <ErrorState onRetry={() => {}} />
        </div>
      </Section>

      <Section title="Dialog">
        <Button onClick={() => setDialogOpen(true)}>Abrir diálogo</Button>
        <Dialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          title="Confirmar"
          description="Tens a certeza?"
          footer={
            <>
              <Button variant="secondary" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={() => setDialogOpen(false)}>Confirmar</Button>
            </>
          }
        >
          <p className="text-[length:var(--fs-sm)]">Conteúdo do diálogo.</p>
        </Dialog>
      </Section>

      <Section title="Toast">
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => toast.push("info", "Informação")}>Info</Button>
          <Button onClick={() => toast.push("success", "Guardado")}>
            Success
          </Button>
          <Button onClick={() => toast.push("error", "Falhou")}>Error</Button>
        </div>
      </Section>

      <Section title="Tooltip">
        <Tooltip content="Isto é uma dica">
          <Button variant="secondary">Passa o rato</Button>
        </Tooltip>
      </Section>

      <Section title="StudyCheckboxes">
        <StudyCheckboxes read={read} understood={true} onReadChange={setRead} />
      </Section>

      <Section title="GospelCard">
        <GospelCard
          slug="o-nascimento-de-jesus"
          title="O Nascimento de Jesus"
          gospelReference="Mateus 2"
          summary="O nascimento de Jesus em Belém, cumprindo as profecias do Antigo Testamento sobre o Messias prometido."
        />
      </Section>

      <Section title="SectionCard">
        <SectionCard
          title="Exemplo"
          subtitle="Subtítulo opcional"
          description="Texto descritivo do card."
          cta={<Button>CTA</Button>}
        />
      </Section>

      <Section title="ExternalVideoCard">
        <ExternalVideoCard
          youtubeId="dQw4w9WgXcQ"
          title="A história da Bíblia"
          description="Do Génesis ao Apocalipse."
          href="https://www.youtube.com/watch?v=dQw4w9WgXcQ"
        />
      </Section>

      <Section title="PostCard">
        <PostCard
          post={{
            id: "00000000-0000-0000-0000-000000000001",
            category: "entendimento",
            title: "Sobre o amor de Deus",
            content: "Texto de exemplo para visualizar o card.",
            status: "published",
            likesCount: 12,
            isLiked: false,
            isMine: false,
            author: { username: "João Silva" },
            gospelCardSlug: "o-nascimento-de-jesus",
            createdAt: new Date().toISOString(),
            publishedAt: new Date().toISOString(),
          }}
        />
      </Section>
    </main>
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
    <section>
      <h2 className="text-[length:var(--fs-lg)] font-medium mb-3">{title}</h2>
      {children}
    </section>
  );
}
