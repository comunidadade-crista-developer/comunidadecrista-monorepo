import { Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "../Button";
import { EmptyState } from "../EmptyState";
import { ErrorState } from "../ErrorState";
import { Skeleton } from "../Skeleton";
import { PostCard } from "../sections/PostCard";
import { PendingPostCard } from "../sections/PendingPostCard";
import type { Post } from "@/lib/api/posts";
import type { PendingPost } from "@/lib/hooks/usePendingPosts";

export interface PostListProps {
  posts: Post[];
  pending?: PendingPost[];
  loading?: boolean;
  error?: Error | null;
  errorDescription?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
  onRetry?: () => void;
  onLike?: (post: Post) => void;
  onDelete?: (post: Post) => void;
  onPendingRetry?: (opId: string) => void;
  onPendingDiscard?: (opId: string) => void;
  onPendingEdit?: (opId: string) => void;
  readOnly?: boolean;
  management?: boolean;
}

export function PostList({
  posts,
  pending = [],
  loading,
  error,
  errorDescription,
  emptyTitle = "Sem partilhas ainda",
  emptyDescription = "Sê o primeiro a partilhar um entendimento.",
  emptyAction,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  onRetry,
  onLike,
  onDelete,
  onPendingRetry,
  onPendingDiscard,
  onPendingEdit,
  readOnly,
  management,
}: PostListProps) {
  if (loading && posts.length === 0 && pending.length === 0) {
    return (
      <div className="flex flex-col gap-4 lg:gap-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-40 w-full" />
        ))}
      </div>
    );
  }

  if (error && posts.length === 0 && pending.length === 0 && !hasNextPage) {
    return <ErrorState description={errorDescription} onRetry={onRetry} />;
  }

  if (posts.length === 0 && pending.length === 0 && !hasNextPage) {
    return (
      <EmptyState
        icon={Inbox}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  // Um cursor de ranking pode repetir um ID quando a ordenação muda.
  const seen = new Set<string>();
  const uniquePosts = posts.filter((post) => {
    if (seen.has(post.id)) return false;
    seen.add(post.id);
    return true;
  });

  // Só correlacionar criações próprias e por chave exacta; não tocar na outbox.
  const confirmedKeys = new Set(
    uniquePosts
      .filter((post) => post.isMine && post.creationKey)
      .map((post) => post.creationKey),
  );
  const visiblePending = pending.filter(
    (entry) =>
      entry.status === "rejected" || !confirmedKeys.has(entry.creationKey),
  );

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      {visiblePending.map((p) => (
        <PendingPostCard
          key={p.opId}
          post={p.post}
          status={p.status}
          error={p.error}
          onRetry={() => onPendingRetry?.(p.opId)}
          onDiscard={() => onPendingDiscard?.(p.opId)}
          onEdit={onPendingEdit ? () => onPendingEdit(p.opId) : undefined}
        />
      ))}

      {uniquePosts.map((p) => (
        <PostCard
          key={p.id}
          post={p}
          showStatus={p.isMine}
          readOnly={readOnly}
          management={management}
          onLike={() => onLike?.(p)}
          onDelete={() => onDelete?.(p)}
        />
      ))}

      {error && (
        <p
          role="status"
          className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]"
        >
          {errorDescription ??
            "Não foi possível actualizar todas as partilhas."}
        </p>
      )}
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
