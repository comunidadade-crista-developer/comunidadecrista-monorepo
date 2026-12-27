import { Copy, Facebook, MessageCircle, Send, Share2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "../Button";
import { Dialog } from "../Dialog";
import { Input } from "../Input";
import {
  shareDestinations,
  shareUrl,
  type ShareTarget,
} from "@/lib/utils/shareLinks";

export function ShareButton({ target }: { target: ShareTarget }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const url = shareUrl(target);
  const links = shareDestinations(url);
  const label =
    "post" in target ? "Partilhar publicação" : "Partilhar ensinamento";

  const nativeShare =
    typeof navigator.share === "function" &&
    (typeof navigator.canShare !== "function" || navigator.canShare({ url }));

  async function shareNative() {
    try {
      await navigator.share({ url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setMessage("Não foi possível partilhar. Usa uma das outras opções.");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Ligação copiada.");
    } catch {
      field.current?.focus();
      field.current?.select();
      setMessage(
        "Não foi possível copiar automaticamente. Copia a ligação seleccionada.",
      );
    }
  }

  const linkClass =
    "min-h-11 px-4 inline-flex items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[color:var(--color-border)] hover:bg-[color:var(--color-surface-2)]";

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        aria-label={label}
        onClick={() => {
          setMessage("");
          setOpen(true);
        }}
      >
        <Share2 size={16} aria-hidden /> Partilhar
      </Button>
      {open && (
        <Dialog
          open={open}
          onOpenChange={setOpen}
          title={label}
          description="Envia apenas a ligação pública. A pessoa que a receber poderá abrir o conteúdo disponível na Comunidade Cristã."
        >
          <div className="flex flex-col gap-3">
            <Input
              ref={field}
              label="Ligação pública"
              value={url}
              readOnly
              onFocus={(event) => event.currentTarget.select()}
            />
            <Button
              type="button"
              variant="secondary"
              onClick={() => void copy()}
              fullWidth
            >
              <Copy size={16} aria-hidden /> Copiar ligação
            </Button>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a
                href={links.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                <MessageCircle size={16} aria-hidden /> WhatsApp
              </a>
              <a
                href={links.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                <Send size={16} aria-hidden /> Telegram
              </a>
              <a
                href={links.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                <Facebook size={16} aria-hidden /> Facebook
              </a>
              {nativeShare && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void shareNative()}
                >
                  <Share2 size={16} aria-hidden /> Mais opções
                </Button>
              )}
            </div>
            <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
              As plataformas externas requerem ligação à Internet.
            </p>
            <p role="status" className="text-[length:var(--fs-sm)]">
              {message}
            </p>
          </div>
        </Dialog>
      )}
    </>
  );
}
