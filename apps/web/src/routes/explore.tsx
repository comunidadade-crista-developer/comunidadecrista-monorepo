import { createFileRoute } from "@tanstack/react-router";
import { RequireAuth } from "@/lib/auth/RequireAuth";
import { AppLayout } from "@/components/layout/AppLayout";
import { CommunionFeed } from "@/components/content/CommunionFeed";
import "@/styles/communion.css";

export const Route = createFileRoute("/explore")({
  component: () => (
    <RequireAuth>
      <AppLayout>
        <div className="communion-page mx-auto max-w-6xl px-4 py-4 lg:px-8 lg:py-6 flex flex-col gap-4">
          <h1 className="font-serif text-[length:var(--fs-3xl)] text-[color:var(--color-primary)]">
            Comunhão
          </h1>
          <CommunionFeed />
        </div>
      </AppLayout>
    </RequireAuth>
  ),
});
