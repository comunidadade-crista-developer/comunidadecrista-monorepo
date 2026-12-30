import { useAuthStore } from "@/lib/stores/authStore";
import { AlertTriangle, Clock, X } from "lucide-react";
import { Badge } from "../Badge";
import { Button } from "../Button";
import { Card } from "../Card";
import { Avatar } from "../Avatar";
import type { Post } from "@/lib/api/posts";
import type { OutboxStatus } from "@/lib/db/dexie";

export interface PendingPostCardProps {
  post: Post;
  status: OutboxStatus;
  error?: { code: string; message?: string };
  onRetry: () => void;
  onDiscard: () => void;
  onEdit?: () => void;
}

const ERROR_MESSAGES: Record<string, string> = {
  contains_link: "Ligações externas não são permitidas.",
  contains_contact: "Emails e telefones não são permitidos.",
  idempotency_key_conflict: "Erro interno. Tenta novamente.",
  not_found: "Operação não encontrada.",
  forbidden: "Não tens permissão.",
  internal: "Erro no servidor. Tenta mais tarde.",
  gospel_card_not_found: "Este ensinamento já não está disponível.",
  invalid_operation: "Esta partilha não pôde ser enviada tal como está.",
};

function errorMessage(code?: string, fallback?: string): string {
  if (!code) return fallback ?? "Não foi possível enviar.";
  return ERROR_MESSAGES[code] ?? fallback ?? "Não foi possível enviar.";
}

export function PendingPostCard({
  post,
  status,
  error,
  onRetry,
  onDiscard,
  onEdit,
}: PendingPostCardProps) {
  const ownName = useAuthStore((state) =>
    state.status === "authenticated" ? state.user?.username : undefined,
  );
  const authorName =
    (post.isMine ? ownName : undefined) ??
    post.author?.username ??
    "[removido]";

  let badge: React.ReactNode = null;
  if (status === "pending" || status === "syncing") {
    badge = (
      <Badge tone="warning">
        <Clock size={12} aria-hidden />
        Aguardando envio
      </Badge>
    );
  } else if (status === "failed") {
    badge = (
      <Badge tone="danger">
        <AlertTriangle size={12} aria-hidden />
        Falhou
      </Badge>
    );
  } else if (status === "rejected") {
    badge = (
      <Badge tone="danger">
        <X size={12} aria-hidden />
        Rejeitado
      </Badge>
    );
  }

  return (
    <Card className="flex flex-col gap-4 lg:p-6 border-dashed">
      <header className="flex items-center gap-3">
        <Avatar username={authorName} size="md" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-[length:var(--fs-sm)] truncate">
              {authorName}
            </span>
            {badge}
          </div>
          <p className="text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
            Agora
          </p>
        </div>
      </header>

      <div>
        <h3 className="font-semibold text-[length:var(--fs-lg)] mb-2 [overflow-wrap:anywhere]">
          {post.title}
        </h3>
        <p className="text-[length:var(--fs-base)] lg:text-[1.0625rem] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
          {post.content}
        </p>
      </div>

      {status === "pending" && error?.code === "rate_limited" && (
        <p className="text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
          Atingiste o limite de envios por agora. Será enviada mais tarde.
        </p>
      )}

      {(status === "failed" || status === "rejected") && (
        <div className="flex flex-col gap-2 pt-2 border-t border-[color:var(--color-border)]">
          <p className="text-[length:var(--fs-xs)] text-[color:var(--color-danger)]">
            {errorMessage(error?.code, error?.message)}
          </p>
          <div className="flex flex-wrap gap-2">
            {status === "failed" && (
              <Button variant="secondary" onClick={onRetry}>
                Tentar novamente
              </Button>
            )}
            {status === "rejected" && onEdit && (
              <Button variant="secondary" onClick={onEdit}>
                Editar
              </Button>
            )}
            <Button variant="ghost" onClick={onDiscard}>
              Apagar
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
