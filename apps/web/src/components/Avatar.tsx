import { cn } from "@/lib/utils/cn";

export interface AvatarProps {
  username: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const sizes = {
  sm: "w-8 h-8 text-[length:var(--fs-xs)]",
  md: "w-10 h-10 text-[length:var(--fs-sm)]",
  lg: "w-14 h-14 text-[length:var(--fs-lg)]",
  xl: "w-24 h-24 text-[length:var(--fs-2xl)]",
};

function initialsOf(username: string): string {
  const cleaned = username.replace(/[^\p{L}\p{N}]/gu, " ").trim();
  const parts = cleaned.split(/\s+/).slice(0, 2);
  if (parts.length === 0) return "?";
  return parts.map((p) => p[0]!.toUpperCase()).join("");
}

function colorOf(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++)
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 45%, 55%)`;
}

export function Avatar({ username, size = "md", className }: AvatarProps) {
  return (
    <div
      role="img"
      aria-label={`Avatar de ${username}`}
      className={cn(
        "inline-flex items-center justify-center rounded-full text-white font-semibold select-none",
        sizes[size],
        className,
      )}
      style={{ backgroundColor: colorOf(username) }}
    >
      {initialsOf(username)}
    </div>
  );
}
