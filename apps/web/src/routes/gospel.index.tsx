import { createFileRoute } from '@tanstack/react-router';
import { RequireAuth } from '@/lib/auth/RequireAuth';
import { AppLayout } from '@/components/layout/AppLayout';
import { GospelCard } from '@/components/sections/GospelCard';

export const Route = createFileRoute('/gospel/')({
  component: GospelListPageGuarded,
});

function GospelListPageGuarded() {
  return (
    <RequireAuth>
      <GospelListPage />
    </RequireAuth>
  );
}

const MOCK = [
  {
    slug: 'o-nascimento-de-jesus',
    title: 'O Nascimento de Jesus',
    gospelReference: 'Mateus 2',
    summary: 'O nascimento de Jesus em Belém, cumprindo as profecias do Antigo Testamento sobre o Messias prometido.',
  },
];

function GospelListPage() {
  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-4">
        <h1 className="font-serif text-[length:var(--fs-2xl)]">Os Ensinamentos de Cristo</h1>
        <div className="flex flex-col gap-3">
          {MOCK.map((c) => (
            <GospelCard key={c.slug} {...c} />
          ))}
        </div>
      </div>
    </AppLayout>
  );
}