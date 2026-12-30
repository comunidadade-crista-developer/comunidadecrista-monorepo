import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen } from "lucide-react";
import { Card } from "@/components/Card";
import { useCards } from "@/lib/hooks/queries/useCards";
import { useReadStates } from "@/lib/hooks/useReadState";

/**
 * Retoma o primeiro ensinamento ainda não marcado como lido.
 * O progresso permanece local e isolado pela conta, tal como na biblioteca.
 */
export function ContinueStudyCard() {
  const { data: cards } = useCards();
  const slugs = cards?.map((card) => card.slug) ?? [];
  const { states, ready } = useReadStates(slugs);

  if (!cards?.length || !ready) return null;

  const nextCard = cards.find((card) => !states.get(card.slug)?.read);

  return (
    <Card className="mb-6 flex flex-col gap-3 border-[color:var(--color-primary)]/40">
      <div className="flex items-center gap-2 text-[color:var(--color-primary)]">
        <BookOpen size={20} aria-hidden />
        <h2 className="font-semibold">
          {nextCard ? "O teu próximo ensinamento" : "Percorre os ensinamentos"}
        </h2>
      </div>
      <div className="min-w-0">
        {nextCard ? (
          <>
            <p className="font-serif text-[length:var(--fs-lg)] font-semibold">
              {nextCard.title}
            </p>
            <p className="text-sm text-[color:var(--color-text-muted)]">
              {nextCard.gospelReference}
            </p>
          </>
        ) : (
          <p className="text-sm text-[color:var(--color-text-muted)]">
            Já marcaste todos os ensinamentos como lidos. Podes rever qualquer
            um ou aprofundar o teu entendimento.
          </p>
        )}
      </div>
      {nextCard ? (
        <Link
          to="/gospel/$slug"
          params={{ slug: nextCard.slug }}
          className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-[var(--radius-md)] bg-[color:var(--color-primary)] px-4 py-2 font-medium text-[color:var(--color-primary-fg)] hover:bg-[color:var(--color-primary-hover)]"
        >
          Continuar a estudar
          <ArrowRight size={16} aria-hidden />
        </Link>
      ) : (
        <Link
          to="/gospel"
          className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-[var(--radius-md)] bg-[color:var(--color-primary)] px-4 py-2 font-medium text-[color:var(--color-primary-fg)] hover:bg-[color:var(--color-primary-hover)]"
        >
          Ver ensinamentos
          <ArrowRight size={16} aria-hidden />
        </Link>
      )}
      <p className="text-xs text-[color:var(--color-text-muted)]">
        Sugestão baseada no progresso guardado neste dispositivo.
      </p>
    </Card>
  );
}
