import { useAuthStore } from "@/lib/stores/authStore";
import type { Post } from "@/lib/api/posts";
import { Avatar } from "../Avatar";
import { Badge } from "../Badge";
import { Card } from "../Card";
import { LikeButton } from "./LikeButton";
import { PostMenu } from "./PostMenu";
import { ShareButton } from "./ShareButton";

const STATUS_LABEL: Record<
  string,
  { label: string; tone: "success" | "warning" | "danger" | "neutral" }
> = {
  published: { label: "Publicado", tone: "success" },
  pending_review: { label: "Em revisão", tone: "warning" },
  rejected: { label: "Rejeitado", tone: "danger" },
  hidden: { label: "Oculto", tone: "neutral" },
};

function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `há ${d} d`;
  return new Date(iso).toLocaleDateString("pt-PT");
}

export interface PostCardProps {
  post: Post;
  showStatus?: boolean;
  readOnly?: boolean;
  management?: boolean;
  onLike?: () => void;
  onDelete?: () => void;
}

export function PostCard({
  post,
  showStatus,
  readOnly,
  management,
  onLike,
  onDelete,
}: PostCardProps) {
  const status = STATUS_LABEL[post.status];
  const ownName = useAuthStore((state) =>
    state.status === "authenticated" ? state.user?.username : undefined,
  );
  const authorName =
    (!readOnly && post.isMine ? ownName : undefined) ??
    post.author?.username ??
    "[removido]";

  return (
    <Card className="flex flex-col gap-4 lg:p-6" data-testid="post-card">
      <header className="flex items-center gap-3">
        <Avatar username={authorName} size="md" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-[length:var(--fs-sm)] truncate">
              {authorName}
            </span>
            {showStatus && status && (
              <Badge tone={status.tone}>{status.label}</Badge>
            )}
          </div>
          <p className="text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
            {formatRelative(post.createdAt)}
          </p>
        </div>
        {!readOnly && <PostMenu post={post} onDelete={onDelete} />}
      </header>

      <div>
        <h3 className="font-semibold text-[length:var(--fs-lg)] mb-2 [overflow-wrap:anywhere]">
          {post.title}
        </h3>
        <p className="text-[length:var(--fs-base)] lg:text-[1.0625rem] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
          {post.content}
        </p>
      </div>

      {management && post.isMine && post.status === "rejected" && (
        <p className="text-sm text-[color:var(--color-text-muted)]">
          Motivo da moderação: {post.moderationReason ?? "Não disponível."}
        </p>
      )}
      {!readOnly && (
        <footer className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[color:var(--color-border)] [&_button:focus-visible]:ring-2 [&_button:focus-visible]:ring-[color:var(--color-primary)]">
          <LikeButton
            disabled={post.status !== "published"}
            isLiked={post.isLiked}
            count={post.likesCount}
            onToggle={() => onLike?.()}
          />
          {post.status === "published" && (
            <ShareButton target={{ post: post.id }} />
          )}
        </footer>
      )}
    </Card>
  );
}
