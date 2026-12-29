import { useRef, useState } from "react";
import { Button } from "@/components/Button";
import { CategoryFilter, type CategorySelection } from "./CategoryFilter";
import { ApiError } from "@/lib/api/client";
import { FilterTabs } from "./FilterTabs";
import { PostList } from "./PostList";
import { ComposerTrigger } from "@/components/compose/ComposerTrigger";
import { usePosts } from "@/lib/hooks/queries/usePosts";
import { useAuth } from "@/lib/hooks/useAuth";
import { usePendingPosts } from "@/lib/hooks/usePendingPosts";
import { useLikePost } from "@/lib/hooks/mutations/useLikePost";
import { useDeletePost } from "@/lib/hooks/mutations/useDeletePost";
import { retryOp, removeOp } from "@/lib/sync/enqueue";
import { editRejectedOp } from "@/lib/sync/editRejected";

type Filter = "recent" | "top" | "liked";

export function CommunionFeed({
  slug,
  title,
}: {
  slug?: string;
  title?: string;
}) {
  const { isAuthenticated } = useAuth();
  const [filter, setFilter] = useState<Filter>("recent");
  const [category, setCategory] = useState<CategorySelection>("all");
  const scrollRegion = useRef<HTMLDivElement>(null);
  const pending = usePendingPosts();
  const like = useLikePost();
  const del = useDeletePost();

  const tabs: { value: Filter; label: string }[] = [
    { value: "recent", label: "Mais recente" },
    { value: "top", label: "Mais amados" },
    ...(isAuthenticated
      ? [{ value: "liked" as const, label: "Que eu amei" }]
      : []),
  ];

  const selectedCategory = slug
    ? "entendimento"
    : category === "all"
      ? undefined
      : category;
  const query = usePosts({
    filter,
    category: selectedCategory,
    gospelCardSlug: slug,
  });
  const posts = query.data?.pages.flatMap((p) => p.posts) ?? [];
  const hasActiveFilters = filter !== "recent" || (!slug && category !== "all");
  const emptyTitle = slug
    ? hasActiveFilters
      ? "Não encontrámos entendimentos com este filtro"
      : "Ainda não há entendimentos"
    : filter === "liked"
      ? "Ainda não gostaste de nenhuma partilha"
      : filter === "top"
        ? "Ainda não há partilhas populares"
        : category !== "all"
          ? "Ainda não há partilhas nesta categoria"
          : "Ainda não há partilhas";
  const emptyDescription = slug
    ? hasActiveFilters
      ? "Altera o filtro para veres outros entendimentos deste ensinamento."
      : "Podes iniciar a conversa partilhando o teu entendimento deste ensinamento."
    : hasActiveFilters
      ? "Não encontrámos conteúdo para esta selecção. Experimenta limpar os filtros."
      : "Quando os irmãos partilharem, encontrarás aqui as suas reflexões. Também podes iniciar uma partilha.";

  const visiblePending =
    filter === "recent"
      ? pending.filter(
          (p) =>
            (!slug || p.post.gospelCardSlug === slug) &&
            (!selectedCategory || p.post.category === selectedCategory),
        )
      : [];

  return (
    <div className={slug ? "flex flex-col gap-4" : "communion-feed"}>
      <div className="communion-composer min-w-0">
        <ComposerTrigger
          placeholder={slug ? "Partilha o teu entendimento..." : undefined}
          prefill={slug ? { gospelCardSlug: slug, title } : undefined}
        />
      </div>

      <div className={slug ? "flex flex-col gap-4" : "communion-filters"}>
        {!slug && (
          <h2 className="hidden text-lg font-semibold xl:block">Filtros</h2>
        )}
        <FilterTabs
          tabs={tabs}
          value={filter}
          onChange={(value) => {
            setFilter(value);
            if (scrollRegion.current) scrollRegion.current.scrollTop = 0;
          }}
          ariaLabel="Filtrar partilhas"
        />

        {!slug && (
          <CategoryFilter
            value={category}
            onChange={(value) => {
              setCategory(value);
              if (scrollRegion.current) scrollRegion.current.scrollTop = 0;
            }}
          />
        )}
        {!slug && (
          <p className="hidden text-sm leading-relaxed text-[color:var(--color-text-muted)] xl:block">
            Partilha com respeito, amor e responsabilidade.
          </p>
        )}
      </div>

      <div
        ref={scrollRegion}
        className={slug ? "min-w-0" : "communion-posts"}
        role={slug ? undefined : "region"}
        aria-label={slug ? undefined : "Lista de partilhas"}
        tabIndex={slug ? undefined : 0}
      >
        <PostList
          posts={posts}
          pending={visiblePending}
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
          emptyAction={
            hasActiveFilters ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setFilter("recent");
                  setCategory("all");
                  if (scrollRegion.current) scrollRegion.current.scrollTop = 0;
                }}
              >
                Limpar filtros
              </Button>
            ) : undefined
          }
          errorDescription={
            query.error instanceof ApiError &&
            query.error.code === "offline_no_cache"
              ? "Esta combinação de filtros ainda não está disponível sem ligação à Internet."
              : undefined
          }
          loading={query.isLoading}
          error={query.error as Error | null}
          hasNextPage={query.hasNextPage}
          isFetchingNextPage={query.isFetchingNextPage}
          onLoadMore={() => query.fetchNextPage()}
          onRetry={() => query.refetch()}
          onLike={like}
          onDelete={del}
          onPendingRetry={retryOp}
          onPendingDiscard={removeOp}
          onPendingEdit={editRejectedOp}
        />
      </div>
    </div>
  );
}
