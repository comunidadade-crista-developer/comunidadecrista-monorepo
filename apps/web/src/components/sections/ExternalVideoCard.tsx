import { Play } from "lucide-react";
import { useState } from "react";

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
  const [src, setSrc] = useState(initial);
  const [failed, setFailed] = useState(false);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group block rounded-[var(--radius-lg)] overflow-hidden border border-[color:var(--color-border)] bg-[color:var(--color-surface)]"
    >
      <div className="relative aspect-video bg-[color:var(--color-surface-2)]">
        {!failed ? (
          <img
            src={src}
            alt=""
            loading="lazy"
            className="w-full h-full object-cover"
            onError={() => {
              if (src !== fallback) setSrc(fallback);
              else setFailed(true);
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[color:var(--color-text-muted)] text-[length:var(--fs-sm)]">
            Vídeo externo
          </div>
        )}
        <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/30 transition-colors">
          <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-white/95 text-[color:var(--color-text)]">
            <Play size={24} fill="currentColor" aria-hidden />
          </span>
        </div>
      </div>
      <div className="p-4">
        <h3 className="font-medium text-[length:var(--fs-base)]">{title}</h3>
        <p className="mt-1 text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
          {description}
        </p>
      </div>
    </a>
  );
}
