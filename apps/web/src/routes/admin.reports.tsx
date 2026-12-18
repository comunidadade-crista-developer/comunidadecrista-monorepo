import { createFileRoute } from '@tanstack/react-router';
export const Route = createFileRoute('/admin/reports')({
  component: () => <section className="flex flex-col gap-3"><h1 className="font-serif text-2xl">Denúncias</h1><p>Área em preparação. Ainda não estão disponíveis consultas ou decisões de moderação.</p></section>,
});
