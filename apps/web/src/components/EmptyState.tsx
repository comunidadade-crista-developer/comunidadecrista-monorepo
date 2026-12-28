import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="flex flex-col items-center gap-3 py-12 text-center"
    >
      <Icon
        className="text-[color:var(--color-text-muted)]"
        size={40}
        aria-hidden
      />
      <h3 className="text-[length:var(--fs-lg)] font-medium">{title}</h3>
      {description && (
        <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)] max-w-sm">
          {description}
        </p>
      )}
      {action}
    </div>
  );
}
