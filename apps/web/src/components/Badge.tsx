import { cn } from "@/lib/utils/cn";

export type BadgeTone =
  "neutral" | "success" | "warning" | "danger" | "info" | "primary";

// Fundos opacos com texto branco: contraste independente do tema.
const tones: Record<BadgeTone, string> = {
  neutral: "bg-[color:var(--color-surface-2)] text-[color:var(--color-text)]",
  primary:
    "bg-[color:var(--color-primary)] text-[color:var(--color-primary-fg)]",
  success: "bg-[#166534] text-white",
  warning: "bg-[#92400e] text-white",
  danger: "bg-[#991b1b] text-white",
  info: "bg-[#1e40af] text-white",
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
