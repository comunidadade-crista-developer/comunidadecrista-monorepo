import { Play } from "lucide-react";
import { useState } from "react";
import { useOnline } from "@/lib/hooks/useOnline";

export interface ExternalVideoCardProps {
  youtubeId: string;
  title: string;
  description: string;
  href: string;
  /** Thumbnail local/remota. Se ausente, usa a do YouTube (maxresdefault). */
  thumbnailSrc?: string;
}

export function ExternalVideoCard({
  youtubeId,
  title,
  description,
  href,
  thumbnailSrc,
}: ExternalVideoCardProps) {
  const fallback = `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
  const initial =
    thumbnailSrc ?? `https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg`;
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const online = useOnline();
  const src = [initial, fallback].find(
    (candidate) =>
      !failedSources.includes(candidate) &&
      (online || (candidate.startsWith("/") && !candidate.startsWith("//"))),
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${title} — ver no YouTube (abre num novo separador)`}
      className="group block hover:no-underline rounded-[var(--radius-lg)] overflow-hidden border border-[color:var(--color-border)] bg-[color:var(--color-surface)]"
    >
      <div className="relative aspect-video bg-[color:var(--color-surface-2)]">
        {src ? (
          <img
            src={src}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
            onError={() => setFailedSources((sources) => [...sources, src])}
          />
        ) : (
          <div className="w-full h-full flex items-end justify-center pb-3 px-2 text-center text-[color:var(--color-text-muted)] text-[length:var(--fs-sm)]">
            {online
              ? "Vídeo externo"
              : "Imagem indisponível sem ligação à Internet"}
          </div>
        )}
        <div
          className={`absolute inset-0 flex items-center justify-center transition-colors ${src ? "bg-black/20 group-hover:bg-black/30" : ""}`}
        >
          <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-white text-[#1c1917]">
            <Play size={24} fill="currentColor" aria-hidden />
          </span>
        </div>
      </div>
      <div className="p-4">
        <h2 className="font-medium text-[length:var(--fs-base)] xl:text-[length:var(--fs-xl)] group-hover:underline">
          {title}
        </h2>
        <p className="mt-1 text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
          {description}
        </p>
        <p className="mt-3 text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
          Ver no YouTube · Requer ligação à Internet
        </p>
      </div>
    </a>
  );
}
