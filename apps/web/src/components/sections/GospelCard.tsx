import { Link } from "@tanstack/react-router";
import { Check, PenLine } from "lucide-react";
import { Badge } from "../Badge";
import { Card } from "../Card";

export interface GospelCardProps {
  slug: string;
  title: string;
  gospelReference: string;
  summary: string;
  read?: boolean;
  understood?: boolean;
}

export function GospelCard({
  slug,
  title,
  gospelReference,
  summary,
  read = false,
  understood = false,
}: GospelCardProps) {
  return (
    <Card className="flex flex-col gap-3 min-w-0">
      <Link
        to="/gospel/$slug"
        params={{ slug }}
        className="flex flex-col gap-2 group"
      >
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold text-[length:var(--fs-lg)] break-words group-hover:text-[color:var(--color-primary)]">
            {title}
          </h2>
          <span className="text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)] break-words">
            {gospelReference}
          </span>
        </div>
        <p className="font-serif text-[length:var(--fs-base)] leading-relaxed break-words text-[color:var(--color-text-muted)]">
          {summary}
        </p>
      </Link>

      {(read || understood) && (
        <div className="flex flex-wrap gap-2">
          {read && (
            <Badge tone="neutral" className="teaching-read-badge">
              <Check size={12} aria-hidden />
              Lido
            </Badge>
          )}
          {understood && (
            <Badge tone="primary">
              <PenLine size={12} aria-hidden />
              Entendimento
            </Badge>
          )}
        </div>
      )}

      <div className="mt-auto pt-1 flex justify-end">
        <Link
          to="/gospel/$slug"
          params={{ slug }}
          className="inline-flex items-center justify-center min-h-11 px-3 rounded-[var(--radius-md)] border border-[color:var(--color-border)] text-[length:var(--fs-sm)] font-medium hover:bg-[color:var(--color-surface-2)]"
        >
          Estudar
        </Link>
      </div>
    </Card>
  );
}
