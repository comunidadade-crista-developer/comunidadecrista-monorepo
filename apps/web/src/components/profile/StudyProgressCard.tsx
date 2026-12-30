import { Link } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";
import { Card } from "@/components/Card";
import { useStudyProgressSummary } from "@/lib/hooks/useStudyProgressSummary";

export function StudyProgressCard() {
  const { read, understood, isLoading } = useStudyProgressSummary();
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="flex items-center gap-2 font-semibold">
        <BookOpen size={20} aria-hidden /> O meu estudo
      </h2>
      <dl className="grid grid-cols-2 gap-3" aria-busy={isLoading}>
        <div className="min-w-0 rounded-[var(--radius-md)] bg-[color:var(--color-surface-2)] p-3">
          <dt className="text-[length:var(--fs-sm)]">Ensinamentos lidos</dt>
          <dd
            data-testid="study-read-count"
            className="font-semibold text-[length:var(--fs-2xl)] text-[color:var(--color-primary)]"
          >
            {isLoading ? "—" : read}
          </dd>
        </div>
        <div className="min-w-0 rounded-[var(--radius-md)] bg-[color:var(--color-surface-2)] p-3">
          <dt className="text-[length:var(--fs-sm)]">Deixou entendimento</dt>
          <dd
            data-testid="study-understood-count"
            className="font-semibold text-[length:var(--fs-2xl)] text-[color:var(--color-primary)]"
          >
            {isLoading ? "—" : understood}
          </dd>
        </div>
      </dl>
      <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
        A leitura é guardada neste dispositivo. Os entendimentos são confirmados
        pela publicação.
      </p>
      <Link
        to="/gospel"
        className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] border border-[color:var(--color-border)] px-4 font-medium"
      >
        Continuar a estudar
      </Link>
    </Card>
  );
}
