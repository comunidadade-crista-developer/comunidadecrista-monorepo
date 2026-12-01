import { createFileRoute } from '@tanstack/react-router';
import { AppLayout } from '@/components/layout/AppLayout';

export const Route = createFileRoute('/contribute')({
  component: () => (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 py-6">
        <h1 className="font-serif text-[length:var(--fs-2xl)]">Contribuir</h1>
        <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)] mt-1">
          Em construção (E11).
        </p>
      </div>
    </AppLayout>
  ),
});