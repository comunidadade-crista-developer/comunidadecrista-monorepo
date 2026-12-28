import { createFileRoute } from "@tanstack/react-router";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/Button";
import { RequireAuth } from "@/lib/auth/RequireAuth";
import { tokenStorage } from "@/lib/auth/tokenStorage";
import { AppLayout } from "@/components/layout/AppLayout";
import { GospelCard } from "@/components/sections/GospelCard";
import { SearchInput } from "@/components/content/SearchInput";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Skeleton } from "@/components/Skeleton";
import { useCards } from "@/lib/hooks/queries/useCards";
import { useReadStates } from "@/lib/hooks/useReadState";
import { useStudyOwner } from "@/lib/hooks/useStudyOwner";
import { useAuthStore } from "@/lib/stores/authStore";
import {
  filterTeachings,
  GOSPEL_BOOKS,
  type GospelBook,
  type GospelProgress,
  type TeachingFilters,
} from "@/lib/utils/teachingFilters";

export const Route = createFileRoute("/gospel/")({
  component: () => (
    <RequireAuth>
      <GospelListGuarded />
    </RequireAuth>
  ),
});

interface LibraryView extends TeachingFilters {
  scroll: number;
  pageScroll: number;
}
const initialView: LibraryView = {
  query: "",
  book: "all",
  progress: "all",
  scroll: 0,
  pageScroll: 0,
};
let remembered: { session: string; view: LibraryView } | undefined;
// Só em memória, nunca na URL ou IndexedDB. Uma nova sessão não herda filtros.
useAuthStore.subscribe((state) => {
  if (
    state.status === "unauthenticated" ||
    remembered?.session !== tokenStorage.bound()
  ) {
    remembered = undefined;
  }
});

function GospelListGuarded() {
  const owner = useStudyOwner();
  const session = tokenStorage.bound();
  return owner && session ? (
    <GospelListPage key={session} session={session} />
  ) : null;
}

function GospelListPage({ session }: { session: string }) {
  const { data: cards, isLoading, isError, refetch } = useCards();
  const [view, setView] = useState<LibraryView>(() =>
    remembered?.session === session ? remembered.view : initialView,
  );
  const region = useRef<HTMLElement>(null);
  const restore = useRef(true);
  const currentView = useRef(view);
  const slugs = useMemo(() => cards?.map((c) => c.slug) ?? [], [cards]);
  const { states, ready } = useReadStates(slugs);
  const waitingForProgress = view.progress !== "all" && !ready;
  const { query, book, progress } = view;
  const filtered = useMemo(
    () => filterTeachings(cards ?? [], { query, book, progress }, states),
    [cards, query, book, progress, states],
  );

  function remember(next: LibraryView) {
    currentView.current = next;
    if (tokenStorage.bound() === session) remembered = { session, view: next };
  }

  function change(patch: Partial<LibraryView>) {
    const next = { ...currentView.current, ...patch, scroll: 0, pageScroll: 0 };
    restore.current = false;
    remember(next);
    setView(next);
    if (region.current) region.current.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  useLayoutEffect(() => {
    if (!restore.current || !region.current || !cards || waitingForProgress)
      return;
    const frame = requestAnimationFrame(() => {
      if (!region.current) return;
      region.current.scrollTop = currentView.current.scroll;
      window.scrollTo(0, currentView.current.pageScroll);
      restore.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [cards, waitingForProgress]);

  useLayoutEffect(() => {
    const recordPageScroll = () => {
      if (restore.current || tokenStorage.bound() !== session) return;
      const next = { ...currentView.current, pageScroll: window.scrollY };
      currentView.current = next;
      remembered = { session, view: next };
    };
    window.addEventListener("scroll", recordPageScroll, { passive: true });
    return () => window.removeEventListener("scroll", recordPageScroll);
  }, [session]);

  const hasFilters = !!query.trim() || book !== "all" || progress !== "all";
  return (
    <AppLayout>
      <div className="gospel-library max-w-7xl mx-auto px-4 py-4 lg:px-8 lg:py-6 flex flex-col gap-3">
        <h1 className="font-serif text-[length:var(--fs-3xl)] text-[color:var(--color-primary)]">
          Os Ensinamentos de Cristo
        </h1>
        <SearchInput
          value={query}
          onChange={(query) => change({ query })}
          placeholder="Pesquisar por título ou passagem"
        />
        <div className="flex flex-wrap gap-2 items-end">
          <div className="flex flex-col flex-1 min-w-0 gap-1 text-sm">
            <label htmlFor="gospel-book">Evangelho</label>
            <select
              id="gospel-book"
              className="min-h-11 w-full rounded-md border border-[#817970] bg-[color:var(--color-surface)] px-2"
              value={book}
              onChange={(e) => change({ book: e.target.value as GospelBook })}
            >
              <option value="all">Todos</option>
              {GOSPEL_BOOKS.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col flex-1 min-w-0 gap-1 text-sm">
            <label htmlFor="gospel-progress">O meu progresso</label>
            <select
              id="gospel-progress"
              className="min-h-11 w-full rounded-md border border-[#817970] bg-[color:var(--color-surface)] px-2"
              value={progress}
              onChange={(e) =>
                change({ progress: e.target.value as GospelProgress })
              }
            >
              <option value="all">Todos</option>
              <option value="unread">Por ler</option>
              <option value="read">Já lidos</option>
              <option value="understood">Com entendimento</option>
            </select>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p
            role="status"
            className="text-sm text-[color:var(--color-text-muted)]"
          >
            {isLoading || waitingForProgress
              ? "A carregar ensinamentos…"
              : cards
                ? `${filtered.length} de ${cards.length} ensinamentos`
                : "Ensinamentos indisponíveis"}
          </p>
          {hasFilters && (
            <button
              type="button"
              className="min-h-11 underline text-sm"
              onClick={() => change(initialView)}
            >
              Limpar filtros
            </button>
          )}
        </div>
        <section
          ref={region}
          aria-label="Lista de ensinamentos"
          tabIndex={0}
          className="gospel-library-scroll min-w-0 p-1"
          onScroll={(event) => {
            if (!restore.current) {
              remember({
                ...currentView.current,
                scroll: event.currentTarget.scrollTop,
              });
            }
          }}
        >
          {(isLoading || waitingForProgress) && (
            <div className="gospel-library-grid">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-40 w-full" />
              ))}
            </div>
          )}
          {isError && <ErrorState onRetry={() => refetch()} />}
          {!isLoading &&
            !waitingForProgress &&
            !isError &&
            filtered.length === 0 && (
              <EmptyState
                icon={BookOpen}
                title={hasFilters ? "Sem resultados" : "Sem ensinamentos ainda"}
                description={
                  hasFilters
                    ? "Não encontrámos ensinamentos com esta selecção. Podes limpar os filtros e voltar a ver a biblioteca."
                    : "Os ensinamentos dos Evangelhos aparecerão aqui quando estiverem disponíveis."
                }
                action={
                  hasFilters ? (
                    <Button
                      variant="secondary"
                      onClick={() => change(initialView)}
                    >
                      Limpar filtros
                    </Button>
                  ) : undefined
                }
              />
            )}
          {!isLoading && !waitingForProgress && filtered.length > 0 && (
            <div className="gospel-library-grid">
              {filtered.map((c) => {
                const state = states.get(c.slug);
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
        </section>
      </div>
    </AppLayout>
  );
}
