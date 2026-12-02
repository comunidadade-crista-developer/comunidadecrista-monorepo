import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { RequireAuth } from '@/lib/auth/RequireAuth';
import { AppLayout } from '@/components/layout/AppLayout';
import { FilterTabs } from '@/components/content/FilterTabs';
import { PostList } from '@/components/content/PostList';
import { usePosts } from '@/lib/hooks/queries/usePosts';
import { useAuth } from '@/lib/hooks/useAuth';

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

  const tabs: { value: Filter; label: string }[] = [
    { value: 'recent', label: 'Mais recente' },
    { value: 'top', label: 'Mais amados' },
    ...(isAuthenticated
      ? [{ value: 'liked' as const, label: 'Que eu amei' }]
      : []),
  ];

  const query = usePosts({ filter });

  const posts = query.data?.pages.flatMap((p) => p.posts) ?? [];

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-4">
        <h1 className="font-serif text-[length:var(--fs-3xl)] text-[color:var(--color-primary)]">
          Comunhão
        </h1>

        <FilterTabs
          tabs={tabs}
          value={filter}
          onChange={setFilter}
          ariaLabel="Filtrar partilhas"
        />
x 
        <PostList
          posts={posts}
          loading={query.isLoading}
          error={query.error as Error | null}
          emptyTitle="Ainda não há partilhas"
          emptyDescription="Sê o primeiro a partilhar um entendimento."
          hasNextPage={query.hasNextPage}
          isFetchingNextPage={query.isFetchingNextPage}
          onLoadMore={() => query.fetchNextPage()}
          onRetry={() => query.refetch()}
          readOnly
        />
      </div>
    </AppLayout>
  );
}