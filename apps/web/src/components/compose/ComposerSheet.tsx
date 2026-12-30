import { useState, type FormEvent } from "react";
import { BookOpen, Music, Sparkles } from "lucide-react";
import {
  checkContent,
  CreatePostRequest,
  POST_CONTENT_MAX,
  POST_TITLE_MAX,
  type PostCategory as CategoryT,
} from "@comunidade/shared";
import {
  useComposerStore,
  type ComposerPrefill,
} from "@/lib/stores/composerStore";
import { useAuth } from "@/lib/hooks/useAuth";
import { useToast } from "@/components/Toast";
import { enqueueOp, removeOp } from "@/lib/sync/enqueue";
import { Dialog } from "@/components/Dialog";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Textarea } from "@/components/Textarea";
import type { Post } from "@/lib/api/posts";

const CATEGORIES: { value: CategoryT; label: string; icon: typeof Sparkles }[] =
  [
    { value: "entendimento", label: "Entendimento", icon: Sparkles },
    { value: "ensinamento", label: "Ensinamento", icon: BookOpen },
    { value: "letra_cancao", label: "Letra de canção", icon: Music },
  ];

export function ComposerSheet() {
  const { isOpen, prefill, close } = useComposerStore();
  const { user } = useAuth();
  const toast = useToast();

  const [category, setCategory] = useState<CategoryT>("entendimento");
  const [title, setTitle] = useState(prefill?.title ?? "");
  const [content, setContent] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [loadedDraft, setLoadedDraft] = useState<ComposerPrefill | null>(null);

  // Reset quando abre
  function handleOpenChange(open: boolean) {
    if (!open) {
      close();
      setCategory("entendimento");
      setTitle("");
      setContent("");
      setErrors({});
      setLoadedDraft(null);
    }
  }

  // Edição de uma partilha recusada: carregar o rascunho uma única vez.
  if (isOpen && prefill?.replacesOpId && loadedDraft !== prefill) {
    setLoadedDraft(prefill);
    setCategory(prefill.category ?? "entendimento");
    setTitle(prefill.title ?? "");
    setContent(prefill.content ?? "");
    setErrors({});
  }

  // Re-sync when prefill changes (open from different contexts)
  if (
    isOpen &&
    !prefill?.replacesOpId &&
    prefill?.title &&
    title === "" &&
    !submitting
  ) {
    setTitle(prefill.title);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrors({});

    const parsed = CreatePostRequest.safeParse({
      category: prefill?.gospelCardSlug ? "entendimento" : category,
      title: prefill?.gospelCardSlug ? (prefill.title ?? title) : title,
      content,
      gospelCardSlug: prefill?.gospelCardSlug,
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "_";
        if (!errs[key]) errs[key] = issue.message;
      }
      setErrors(errs);
      return;
    }

    // O mesmo filtro da API: recusar já, sem perder o texto já escrito.
    const check = checkContent(parsed.data.title, parsed.data.content);
    if (check.reject) {
      const hints = check.violations.map((v) => v.hint).join("; ");
      setErrors({ _: `${hints.charAt(0).toUpperCase()}${hints.slice(1)}.` });
      return;
    }

    if (!user) {
      setErrors({ _: "Sessão expirada. Inicia sessão novamente." });
      return;
    }

    setSubmitting(true);
    try {
      const now = new Date().toISOString();
      const opId = crypto.randomUUID();
      const localPost: Post = {
        id: opId,
        category: parsed.data.category,
        title: parsed.data.title,
        content: parsed.data.content,
        status: "published",
        likesCount: 0,
        isLiked: false,
        isMine: true,
        author: { username: user.username },
        gospelCardSlug: parsed.data.gospelCardSlug ?? null,
        createdAt: now,
        publishedAt: now,
      };

      await enqueueOp({
        ownerId: user.id,
        type: "post.create",
        payload: {
          category: parsed.data.category,
          title: parsed.data.title,
          content: parsed.data.content,
          ...(parsed.data.gospelCardSlug
            ? { gospelCardSlug: parsed.data.gospelCardSlug }
            : {}),
        },
        localPost,
      });

      // A nova já está guardada; só agora se apaga a recusada.
      if (prefill?.replacesOpId) {
        // Falhar aqui não anula a publicação: a antiga continua visível para apagar.
        await removeOp(prefill.replacesOpId).catch(() => undefined);
      }

      toast.push("success", "Partilha guardada.");
      handleOpenChange(false);
    } catch (err) {
      setErrors({
        _: err instanceof Error ? err.message : "Erro ao publicar.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (!isOpen) return null;

  return (
    <Dialog
      open={isOpen}
      onOpenChange={handleOpenChange}
      title="Criar partilha"
      description={
        prefill?.gospelCardSlug
          ? "A partilhar um entendimento sobre um ensinamento."
          : undefined
      }
      footer={
        <>
          <Button
            variant="ghost"
            onClick={() => handleOpenChange(false)}
            disabled={submitting}
          >
            Cancelar
          </Button>
          <Button onClick={handleSubmit} loading={submitting}>
            Publicar
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Avatar username={user?.username ?? "?"} size="md" />
          <span className="font-medium text-[length:var(--fs-sm)]">
            {user?.username ?? "—"}
          </span>
        </div>

        {prefill?.gospelCardSlug ? (
          <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
            Entendimento sobre: {prefill.title ?? prefill.gospelCardSlug}
          </p>
        ) : (
          <div>
            <label className="text-[length:var(--fs-sm)] font-medium mb-1 block">
              Categoria
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setCategory(value)}
                  className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-[var(--radius-md)] border text-[length:var(--fs-sm)] ${
                    category === value
                      ? "border-[color:var(--color-primary)] bg-[color:var(--color-primary)] text-[color:var(--color-primary-fg)]"
                      : "border-[color:var(--color-border)] hover:bg-[color:var(--color-surface-2)]"
                  }`}
                >
                  <Icon size={14} aria-hidden />
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        <Input
          label="Título"
          value={prefill?.gospelCardSlug ? (prefill.title ?? title) : title}
          readOnly={Boolean(prefill?.gospelCardSlug && prefill.title)}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={POST_TITLE_MAX}
          error={errors.title}
          disabled={submitting}
          required
        />

        <Textarea
          label="Conteúdo"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          maxLength={POST_CONTENT_MAX}
          rows={6}
          error={errors.content}
          disabled={submitting}
          required
        />
        <p className="text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)] text-right">
          {content.length}/{POST_CONTENT_MAX}
        </p>

        <div className="rounded-[var(--radius-md)] bg-[color:var(--color-surface-2)] p-3 text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
          Não aceitamos ligações externas, emails ou telefones por segurança.
        </div>

        {errors._ && (
          <p
            role="alert"
            className="text-[length:var(--fs-sm)] text-[color:var(--color-danger)]"
          >
            {errors._}
          </p>
        )}
      </form>
    </Dialog>
  );
}
