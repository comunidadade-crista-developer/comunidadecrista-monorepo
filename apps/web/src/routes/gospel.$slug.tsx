import { createFileRoute, Link } from '@tanstack/react-router';
import { RequireAuth } from '@/lib/auth/RequireAuth';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card } from '@/components/Card';
import { StudyCheckboxes } from '@/components/sections/StudyCheckboxes';

export const Route = createFileRoute('/gospel/$slug')({
  component: StudyPageGuarded,
});

function StudyPageGuarded() {
  return (
    <RequireAuth>
      <StudyPage />
    </RequireAuth>
  );
}

function StudyPage() {
  const { slug } = Route.useParams();
  const [read, setRead] = useState(false);
  const [understood, setUnderstood] = useState(false);

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-4">
        <Link to="/gospel" className="inline-flex items-center gap-1 text-[length:var(--fs-sm)]">
          <ArrowLeft size={16} aria-hidden />
          Voltar
        </Link>
        <h1 className="font-serif text-[length:var(--fs-2xl)] capitalize">
          {slug.replace(/-/g, ' ')}
        </h1>

        <Card className="flex flex-col gap-4">
          <section>
            <h2 className="font-semibold mb-2">Leia os versículos</h2>
            <div className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)] space-y-2">
              <p><strong>Antigo Testamento:</strong> Isaías 7:14; Isaías 9:6-7; Miqueias 5:2</p>
              <p><strong>Novo Testamento:</strong> Mateus 1:18-25; Mateus 2:1-12; Lucas 2:1-20</p>
            </div>
          </section>

          <StudyCheckboxes
            read={read}
            understood={understood}
            onReadChange={setRead}
            onUnderstoodChange={setUnderstood}
          />
        </Card>

        <div className="flex flex-col gap-2">
          <Link
            to="/compose"
            className="inline-flex items-center justify-center h-11 px-5 rounded-[var(--radius-md)] bg-[color:var(--color-primary)] text-[color:var(--color-primary-fg)] font-medium"
          >
            Deixar o teu entendimento
          </Link>
          <Link
            to="/explore"
            className="inline-flex items-center justify-center h-11 px-5 rounded-[var(--radius-md)] border border-[color:var(--color-border)] font-medium"
          >
            Ler os entendimentos dos irmãos
          </Link>
        </div>
      </div>
    </AppLayout>
  );
}