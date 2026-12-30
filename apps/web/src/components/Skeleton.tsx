import { cn } from "@/lib/utils/cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse-soft rounded-[var(--radius-md)] bg-[color:var(--color-surface-2)]",
        className,
      )}
      aria-hidden
    />
  );
}
