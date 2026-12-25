import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BookOpen } from "lucide-react";
import { RequireAuth } from "@/lib/auth/RequireAuth";
import { AppLayout } from "@/components/layout/AppLayout";
import { GospelCard } from "@/components/sections/GospelCard";
import { SearchInput } from "@/components/content/SearchInput";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Skeleton } from "@/components/Skeleton";
import { useCards } from "@/lib/hooks/queries/useCards";
import { useReadStates } from "@/lib/hooks/useReadState";

export const Route = createFileRoute("/gospel/")({
  component: () => (
    <RequireAuth>
      <GospelListPage />
    </RequireAuth>
  ),
});

function GospelListPage() {
  const { data: cards, isLoading, isError, refetch } = useCards();
  const [query, setQuery] = useState("");

  const slugs = useMemo(() => cards?.map((c) => c.slug) ?? [], [cards]);
  const readStates = useReadStates(slugs);

  const filtered = useMemo(() => {
    if (!cards) return [];
    if (!query.trim()) return cards;
    const q = query.trim().toLowerCase();
    return cards.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        c.gospelReference.toLowerCase().includes(q),
    );
  }, [cards, query]);

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-4">
        <h1 className="font-serif text-[length:var(--fs-3xl)] text-[color:var(--color-primary)]">
          Os Ensinamentos de Cristo
        </h1>

        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Pesquisar por título ou passagem"
        />

        {isLoading && (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-40 w-full" />
            ))}
          </div>
        )}

        {isError && <ErrorState onRetry={() => refetch()} />}

        {!isLoading && !isError && filtered.length === 0 && (
          <EmptyState
            icon={BookOpen}
            title={query ? "Sem resultados" : "Sem cards ainda"}
            description={
              query
                ? "Tenta outra pesquisa."
                : "Os ensinamentos aparecerão aqui."
            }
          />
        )}

        {!isLoading && filtered.length > 0 && (
          <div className="flex flex-col gap-3">
            {filtered.map((c) => {
              const state = readStates.get(c.slug);
              return (
                <GospelCard
                  key={c.slug}
                  slug={c.slug}
                  title={c.title}
                  gospelReference={c.gospelReference}
                  summary={c.summary}
                  read={state?.read}
                  understood={state?.understood}
                />
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
