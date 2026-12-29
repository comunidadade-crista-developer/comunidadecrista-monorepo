import { useId, useRef, useState } from "react";
import { PostStatus } from "@comunidade/shared";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Input } from "@/components/Input";
import { PostList } from "@/components/content/PostList";
import { ApiError } from "@/lib/api/client";
import { useOwnPosts } from "@/lib/hooks/queries/useOwnPosts";
import { usePendingPosts } from "@/lib/hooks/usePendingPosts";
import { useOnline } from "@/lib/hooks/useOnline";
import { useLikePost } from "@/lib/hooks/mutations/useLikePost";
import { useDeletePost } from "@/lib/hooks/mutations/useDeletePost";
import { retryOp, removeOp } from "@/lib/sync/enqueue";
import { editRejectedOp } from "@/lib/sync/editRejected";

type Selection = "all" | "local" | PostStatus;

export function MyPostsCard({ ownerId }: { ownerId: string }) {
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<Selection>("all");
  const statusId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const resetScroll = () => listRef.current?.scrollTo({ top: 0 });
  const online = useOnline();
  const pending = usePendingPosts();
  const like = useLikePost();
  const del = useDeletePost();
  const query = useOwnPosts(ownerId, {
    search,
    status: status === "all" || status === "local" ? undefined : status,
  });
  const total = query.data?.pages[0]?.total;
  const visiblePending =
    status === "all" || status === "local"
      ? pending.filter(({ post }) =>
          [post.title, post.content].some((text) =>
            text.toLowerCase().includes(search.toLowerCase()),
          ),
        )
      : [];
  const localOnly = status === "local";
  return (
    <Card className="profile-history-body flex flex-col gap-3">
      <p className="text-sm">
        Total de partilhas no servidor (última consulta):{" "}
        <strong data-testid="own-posts-total">{total ?? "—"}</strong>
      </p>
      <p className="text-sm text-[color:var(--color-text-muted)]">
        {pending.length} na fila local.{" "}
        {!online && "Dados guardados; podem estar desactualizados."}
      </p>
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (draft.trim() !== search) resetScroll();
          setSearch(draft.trim());
        }}
      >
        <Input
          label="Pesquisar partilhas"
          type="search"
          maxLength={120}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <div className="flex gap-2">
          <Button type="submit" variant="secondary">
            Pesquisar
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              if (search) resetScroll();
              setDraft("");
              setSearch("");
            }}
          >
            Limpar
          </Button>
        </div>
      </form>
      <label htmlFor={statusId} className="text-sm">
        Estado da partilha
      </label>
      <select
        id={statusId}
        className="min-h-11 rounded-[var(--radius-md)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3"
        value={status}
        onChange={(event) => {
          const value = event.target.value;
          const parsed = PostStatus.safeParse(value);
          if (value === "all" || value === "local" || parsed.success) {
            if (value !== status) resetScroll();
            if (value === "all" || value === "local") setStatus(value);
            else if (parsed.success) setStatus(parsed.data);
          }
        }}
      >
        <option value="all">Todos os estados</option>
        <option value="published">Publicadas</option>
        <option value="pending_review">Em revisão</option>
        <option value="rejected">Rejeitadas</option>
        <option value="hidden">Ocultas</option>
        <option value="local">Fila local</option>
      </select>
      <div
        ref={listRef}
        className="profile-history-list"
        role="region"
        aria-label="Lista das minhas partilhas"
        tabIndex={0}
      >
        <PostList
          management
          posts={
            localOnly
              ? []
              : (query.data?.pages.flatMap((page) => page.posts) ?? [])
          }
          pending={visiblePending}
          loading={!localOnly && query.isLoading}
          error={localOnly ? null : query.error}
          errorDescription={
            query.error instanceof ApiError &&
            query.error.code === "offline_no_cache"
              ? "Esta pesquisa ainda não está disponível sem ligação à Internet."
              : undefined
          }
          emptyTitle="Sem partilhas neste filtro"
          emptyDescription="Experimenta outra pesquisa ou estado."
          hasNextPage={!localOnly && query.hasNextPage}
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
    </Card>
  );
}
