import { useState } from "react";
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
  const visiblePending =
    filter === "recent"
      ? pending.filter(
          (p) =>
            (!slug || p.post.gospelCardSlug === slug) &&
            (!selectedCategory || p.post.category === selectedCategory),
        )
      : [];

  return (
    <div className="flex flex-col gap-4">
      <ComposerTrigger
        placeholder={slug ? "Partilha o teu entendimento..." : undefined}
        prefill={slug ? { gospelCardSlug: slug, title } : undefined}
      />

      <FilterTabs
        tabs={tabs}
        value={filter}
        onChange={setFilter}
        ariaLabel="Filtrar partilhas"
      />

      {!slug && <CategoryFilter value={category} onChange={setCategory} />}

      <PostList
        posts={posts}
        pending={visiblePending}
        emptyDescription={
          slug
            ? "Partilha o teu entendimento deste ensinamento ou selecciona outro filtro."
            : "Experimenta seleccionar outro filtro ou categoria."
        }
        errorDescription={
          query.error instanceof ApiError &&
          query.error.code === "offline_no_cache"
            ? "Esta combinação de filtros ainda não está disponível offline."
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
      />
    </div>
  );
}
