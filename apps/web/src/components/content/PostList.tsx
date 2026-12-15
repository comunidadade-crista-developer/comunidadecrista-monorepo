import { Inbox } from 'lucide-react';
import { Button } from '../Button';
import { EmptyState } from '../EmptyState';
import { ErrorState } from '../ErrorState';
import { Skeleton } from '../Skeleton';
import { PostCard } from '../sections/PostCard';
import { PendingPostCard } from '../sections/PendingPostCard';
import type { Post } from '@/lib/api/posts';
import type { PendingPost } from '@/lib/hooks/usePendingPosts';

export interface PostListProps {
  posts: Post[];
  pending?: PendingPost[];
  loading?: boolean;
  error?: Error | null;
  emptyTitle?: string;
  emptyDescription?: string;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
  onRetry?: () => void;
  onLike?: (post: Post) => void;
  onDelete?: (post: Post) => void;
  onPendingRetry?: (opId: string) => void;
  onPendingDiscard?: (opId: string) => void;
  readOnly?: boolean;
}

export function PostList({
  posts,
  pending = [],
  loading,
  error,
  emptyTitle = 'Sem partilhas ainda',
  emptyDescription = 'Sê o primeiro a partilhar um entendimento.',
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  onRetry,
  onLike,
  onDelete,
  onPendingRetry,
  onPendingDiscard,
  readOnly,
}: PostListProps) {
  if (loading && posts.length === 0 && pending.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-40 w-full" />
        ))}
      </div>
    );
  }

  if (error && posts.length === 0 && pending.length === 0) {
    return <ErrorState onRetry={onRetry} />;
  }

  if (posts.length === 0 && pending.length === 0) {
    return <EmptyState icon={Inbox} title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="flex flex-col gap-3">
      {pending.map((p) => (
        <PendingPostCard
          key={p.opId}
          post={p.post}
          status={p.status}
          error={p.error}
          onRetry={() => onPendingRetry?.(p.opId)}
          onDiscard={() => onPendingDiscard?.(p.opId)}
        />
      ))}

      {posts.map((p) => (
        <PostCard
          key={p.id}
          post={p}
          readOnly={readOnly}
          onLike={() => onLike?.(p)}
          onDelete={() => onDelete?.(p)}
        />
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