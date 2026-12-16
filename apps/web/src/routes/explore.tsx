import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { RequireAuth } from '@/lib/auth/RequireAuth';
import { AppLayout } from '@/components/layout/AppLayout';
import { CategoryFilter, type CategorySelection } from '@/components/content/CategoryFilter';
import { ApiError } from '@/lib/api/client';
import { FilterTabs } from '@/components/content/FilterTabs';
import { PostList } from '@/components/content/PostList';
import { ComposerTrigger } from '@/components/compose/ComposerTrigger';
import { usePosts } from '@/lib/hooks/queries/usePosts';
import { useAuth } from '@/lib/hooks/useAuth';
import { usePendingPosts } from '@/lib/hooks/usePendingPosts';
import { useLikePost } from '@/lib/hooks/mutations/useLikePost';
import { useDeletePost } from '@/lib/hooks/mutations/useDeletePost';
import { retryOp, removeOp } from '@/lib/sync/enqueue';

export const Route = createFileRoute('/explore')({
  component: () => (
    <RequireAuth>
      <ExplorePage />
    </RequireAuth>
  ),
});

type Filter = 'recent' | 'top' | 'liked';

function ExplorePage() {
  const { isAuthenticated } = useAuth();
  const [filter, setFilter] = useState<Filter>('recent');
  const [category, setCategory] = useState<CategorySelection>('all');
  const pending = usePendingPosts();
  const like = useLikePost();
  const del = useDeletePost();

  const tabs: { value: Filter; label: string }[] = [
    { value: 'recent', label: 'Mais recente' },
    { value: 'top', label: 'Mais amados' },
    ...(isAuthenticated
      ? [{ value: 'liked' as const, label: 'Que eu amei' }]
      : []),
  ];

  const query = usePosts({ filter, category: category === 'all' ? undefined : category });
  const posts = query.data?.pages.flatMap((p) => p.posts) ?? [];

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-4">
        <h1 className="font-serif text-[length:var(--fs-3xl)] text-[color:var(--color-primary)]">
          Comunhão
        </h1>

        <ComposerTrigger />

        <FilterTabs
          tabs={tabs}
          value={filter}
          onChange={setFilter}
          ariaLabel="Filtrar partilhas"
        />

        <CategoryFilter value={category} onChange={setCategory} />

        <PostList
          posts={posts}
          pending={filter === 'recent' ? pending.filter((p) => category === 'all' || p.post.category === category) : []}
          emptyDescription="Experimenta seleccionar outro filtro ou categoria."
          errorDescription={query.error instanceof ApiError && query.error.code === 'offline_no_cache'
            ? 'Esta combinação de filtros ainda não está disponível offline.'
            : undefined}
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
    </AppLayout>
  );
}