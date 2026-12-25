import { Heart } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils/cn";
import { formatLikeCount } from "@/lib/utils/formatLikeCount";

export interface LikeButtonProps {
  isLiked: boolean;
  count: number;
  onToggle: () => void;
  disabled?: boolean;
}

export function LikeButton({
  isLiked,
  count,
  onToggle,
  disabled,
}: LikeButtonProps) {
  const [pulse, setPulse] = useState(false);

  function handleClick() {
    if (disabled) return;
    if (!isLiked) {
      setPulse(true);
      setTimeout(() => setPulse(false), 250);
    }
    onToggle();
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      title={`${count.toLocaleString("pt-PT")} ${count === 1 ? "Amém" : "Améns"}`}
      aria-description={`${count.toLocaleString("pt-PT")} ${count === 1 ? "Amém" : "Améns"}`}
      aria-pressed={isLiked}
      aria-label={isLiked ? "Remover Amém" : "Dar Amém"}
      className={cn(
        "flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-md)] text-[length:var(--fs-sm)] transition-colors",
        "hover:bg-[color:var(--color-surface-2)]",
        disabled && "opacity-50 cursor-not-allowed",
        isLiked && "text-[color:var(--color-danger)]",
      )}
    >
      <Heart
        size={16}
        fill={isLiked ? "currentColor" : "none"}
        className={cn("transition-transform", pulse && "scale-125")}
        aria-hidden
      />
      <span>{formatLikeCount(count)}</span>
    </button>
  );
}
