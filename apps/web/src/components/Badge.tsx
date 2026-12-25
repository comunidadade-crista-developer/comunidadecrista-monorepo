import { cn } from "@/lib/utils/cn";

export type BadgeTone =
  "neutral" | "success" | "warning" | "danger" | "info" | "primary";

const tones: Record<BadgeTone, string> = {
  neutral:
    "bg-[color:var(--color-surface-2)] text-[color:var(--color-text-muted)]",
  primary:
    "bg-[color:var(--color-primary)] text-[color:var(--color-primary-fg)]",
  success: "bg-[color:var(--color-success)] text-white",
  warning: "bg-[color:var(--color-warning)] text-white",
  danger: "bg-[color:var(--color-danger)] text-white",
  info: "bg-[color:var(--color-info)] text-white",
};

export interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}

export function Badge({ tone = "neutral", children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[var(--radius-full)] px-2 py-0.5 text-[length:var(--fs-xs)] font-medium",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
