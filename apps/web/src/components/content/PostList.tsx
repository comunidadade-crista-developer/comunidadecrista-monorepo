import { Inbox } from 'lucide-react';
import { Button } from '../Button';
import { EmptyState } from '../EmptyState';
import { ErrorState } from '../ErrorState';
import { Skeleton } from '../Skeleton';
import { PostCard } from '../sections/PostCard';
import type { Post } from '@/lib/api/posts';

export interface PostListProps {
  posts: Post[];
  loading?: boolean;
  error?: Error | null;
  emptyTitle?: string;
  emptyDescription?: string;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
  onRetry?: () => void;
  readOnly?: boolean;
}

export function PostList({
  posts,
  loading,
  error,
  emptyTitle = 'Sem partilhas ainda',
  emptyDescription = 'Sê o primeiro a partilhar um entendimento.',
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  onRetry,
  readOnly,
}: PostListProps) {
  if (loading) {
    return (
      <div className="flex flex-col gap-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-40 w-full" />
        ))}
      </div>
    );
  }

  if (error) {
    return <ErrorState onRetry={onRetry} />;
  }

  if (posts.length === 0) {
    return <EmptyState icon={Inbox} title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="flex flex-col gap-3">
      {posts.map((p) => (
        <PostCard key={p.id} post={p} readOnly={readOnly} />
      ))}
      {hasNextPage && (
        <Button
          variant="secondary"
          onClick={onLoadMore}
          loading={isFetchingNextPage}
          fullWidth
        >
          Ver mais
        </Button>
      )}
    </div>
  );
}