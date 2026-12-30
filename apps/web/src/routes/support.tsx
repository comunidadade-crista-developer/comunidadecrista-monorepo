import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/layout/AppLayout";
import { SupportContact } from "@/components/support/SupportContact";
import { SupportFaq } from "@/components/support/SupportFaq";
import { ProjectFooter } from "@/components/layout/ProjectFooter";

export const Route = createFileRoute("/support")({ component: SupportPage });

function SupportPage() {
  return (
    <AppLayout>
      <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6 xl:max-w-6xl xl:px-8 xl:py-8">
        <header className="flex flex-col gap-2">
          <h1 className="font-serif text-[length:var(--fs-3xl)] text-[color:var(--color-primary)]">
            Suporte
          </h1>
          <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
            Estamos aqui para ajudar-te a utilizar a Comunidade Cristã.
          </p>
        </header>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] xl:items-start">
          <SupportContact />
          <SupportFaq />
        </div>
        <ProjectFooter />
      </div>
    </AppLayout>
  );
}
