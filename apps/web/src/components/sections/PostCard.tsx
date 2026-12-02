import { Heart, MoreHorizontal, Share2, Trash2 } from 'lucide-react';
import type { PostPublic } from '@comunidade/shared';
import { Avatar } from '../Avatar';
import { Badge } from '../Badge';
import { Card } from '../Card';

const STATUS_LABEL: Record<
  string,
  { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  published: { label: 'Publicado', tone: 'success' },
  pending_review: { label: 'Em revisão', tone: 'warning' },
  rejected: { label: 'Rejeitado', tone: 'danger' },
  hidden: { label: 'Oculto', tone: 'neutral' },
};

function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `há ${d} d`;
  return new Date(iso).toLocaleDateString('pt-PT');
}

export interface PostCardProps {
  post: PostPublic;
  showStatus?: boolean;
  readOnly?: boolean;
  onLike?: () => void;
  onShare?: () => void;
  onReport?: () => void;
  onDelete?: () => void;
}

export function PostCard({
  post,
  showStatus,
  readOnly,
  onLike,
  onShare,
  onReport,
  onDelete,
}: PostCardProps) {
  const status = STATUS_LABEL[post.status];
  const authorName = post.author?.username ?? '[removido]';

  return (
    <Card className="flex flex-col gap-3" data-testid="post-card">
      <header className="flex items-center gap-3">
        <Avatar username={authorName} size="md" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-[length:var(--fs-sm)] truncate">
              {authorName}
            </span>
            {showStatus && status && <Badge tone={status.tone}>{status.label}</Badge>}
          </div>
          <p className="text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
            {formatRelative(post.createdAt)}
          </p>
        </div>
        {!readOnly && post.isMine && (
          <button
            onClick={onDelete}
            aria-label="Apagar partilha"
            className="p-2 rounded-[var(--radius-md)] hover:bg-[color:var(--color-surface-2)] text-[color:var(--color-text-muted)]"
          >
            <Trash2 size={16} aria-hidden />
          </button>
        )}
      </header>

      <div>
        <h3 className="font-semibold text-[length:var(--fs-base)] mb-1">{post.title}</h3>
        <p className="text-[length:var(--fs-sm)] leading-relaxed whitespace-pre-wrap">
          {post.content}
        </p>
      </div>

      {!readOnly && (
        <footer className="flex items-center gap-1 pt-2 border-t border-[color:var(--color-border)]">
          <button
            onClick={onLike}
            className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-md)] hover:bg-[color:var(--color-surface-2)] text-[length:var(--fs-sm)]"
            aria-pressed={post.isLiked}
          >
            <Heart
              size={16}
              fill={post.isLiked ? 'currentColor' : 'none'}
              className={post.isLiked ? 'text-[color:var(--color-primary)]' : undefined}
              aria-hidden
            />
            <span>{post.likesCount}</span>
          </button>
          <button
            onClick={onShare}
            className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-md)] hover:bg-[color:var(--color-surface-2)] text-[length:var(--fs-sm)]"
          >
            <Share2 size={16} aria-hidden />
            <span>Partilhar</span>
          </button>
          {!post.isMine && (
            <button
              onClick={onReport}
              aria-label="Denunciar"
              className="px-3 h-9 inline-flex items-center justify-center rounded-[var(--radius-md)] hover:bg-[color:var(--color-surface-2)] text-[color:var(--color-text-muted)]"
            >
              <MoreHorizontal size={16} aria-hidden />
            </button>
          )}
        </footer>
      )}
    </Card>
  );
}