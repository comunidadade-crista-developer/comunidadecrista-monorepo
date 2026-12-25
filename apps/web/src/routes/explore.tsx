import { createFileRoute } from "@tanstack/react-router";
import { RequireAuth } from "@/lib/auth/RequireAuth";
import { AppLayout } from "@/components/layout/AppLayout";
import { CommunionFeed } from "@/components/content/CommunionFeed";

export const Route = createFileRoute("/explore")({
  component: () => (
    <RequireAuth>
      <AppLayout>
        <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-4">
          <h1 className="font-serif text-[length:var(--fs-3xl)] text-[color:var(--color-primary)]">
            Comunhão
          </h1>
          <CommunionFeed />
        </div>
      </AppLayout>
    </RequireAuth>
  ),
});
