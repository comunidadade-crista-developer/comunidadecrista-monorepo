import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "../Card";

export interface SectionCardProps {
  title: string;
  subtitle?: string;
  description: string;
  cta: ReactNode;
  icon?: LucideIcon;
}

export function SectionCard({
  title,
  subtitle,
  description,
  cta,
  icon: Icon,
}: SectionCardProps) {
  return (
    <Card className="flex flex-col gap-3 text-center items-center xl:p-5">
      <div className="flex flex-col items-center gap-1">
        <div className="flex items-center gap-2">
          {Icon && (
            <Icon
              size={20}
              className="shrink-0 text-[color:var(--color-primary)]"
              aria-hidden
            />
          )}
          <h2 className="font-serif text-[length:var(--fs-xl)] font-semibold">
            {title}
          </h2>
        </div>
        {subtitle && (
          <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
            {subtitle}
          </p>
        )}
      </div>
      <p className="text-[length:var(--fs-sm)] leading-relaxed max-w-[26rem]">
        {description}
      </p>
      <div className="mt-auto max-w-full">{cta}</div>
    </Card>
  );
}
