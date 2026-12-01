import { Play } from 'lucide-react';

export interface ExternalVideoCardProps {
  youtubeId: string;
  title: string;
  description: string;
  href: string;
}

export function ExternalVideoCard({ youtubeId, title, description, href }: ExternalVideoCardProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group block rounded-[var(--radius-lg)] overflow-hidden border border-[color:var(--color-border)] bg-[color:var(--color-surface)]"
    >
      <div className="relative aspect-video bg-[color:var(--color-surface-2)]">
        <img
          src={`https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg`}
          alt=""
          loading="lazy"
          className="w-full h-full object-cover"
        />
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