import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/dev')({
  component: () => (
    <main className="p-6">
      <h1 className="font-serif text-2xl">Componentes — E7c</h1>
      <p className="text-[color:var(--color-text-muted)] mt-2">
        Preenchido na próxima entrega.
      </p>
    </main>
  ),
});