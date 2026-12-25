import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
export function ContributionAccordion({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <details className="group border border-[color:var(--color-border)] rounded-[var(--radius-lg)] bg-[color:var(--color-surface)]">
      <summary className="cursor-pointer list-none min-h-11 px-4 py-3 flex items-center justify-between gap-2">
        <span className="font-semibold text-[length:var(--fs-base)]">
          {title}
        </span>
        <ChevronDown
          size={18}
          className="shrink-0 transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="px-4 pb-4 flex flex-col gap-3">{children}</div>
    </details>
  );
}

export function ContributionItem({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="shrink-0 w-9 h-9 inline-flex items-center justify-center rounded-full bg-[color:var(--color-surface-2)] text-[color:var(--color-primary)]">
        {icon}
      </div>
      <div className="flex flex-col min-w-0">
        <span className="font-medium text-[length:var(--fs-sm)]">{title}</span>
        <span className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
          {description}
        </span>
      </div>
    </div>
  );
}
