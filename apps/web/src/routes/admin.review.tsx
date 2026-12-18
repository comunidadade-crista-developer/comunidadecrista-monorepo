import { createFileRoute } from '@tanstack/react-router';
export const Route = createFileRoute('/admin/review')({
  component: () => <section className="flex flex-col gap-3"><h1 className="font-serif text-2xl">Fila de revisão</h1><p>Área em preparação. Ainda não estão disponíveis consultas ou decisões de moderação.</p></section>,
});
