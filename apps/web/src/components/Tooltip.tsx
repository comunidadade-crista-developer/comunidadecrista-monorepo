import * as RT from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";

export interface TooltipProps {
  content: string;
  children: ReactNode;
  side?: "top" | "right" | "bottom" | "left";
}

export function Tooltip({ content, children, side = "top" }: TooltipProps) {
  return (
    <RT.Root delayDuration={300}>
      <RT.Trigger asChild>{children}</RT.Trigger>
      <RT.Portal>
        <RT.Content
          side={side}
          sideOffset={6}
          className="z-50 rounded-[var(--radius-sm)] bg-[color:var(--color-text)] text-[color:var(--color-bg)] px-2 py-1 text-[length:var(--fs-xs)] animate-fade-in"
        >
          {content}
          <RT.Arrow className="fill-[color:var(--color-text)]" />
        </RT.Content>
      </RT.Portal>
    </RT.Root>
  );
}

export const TooltipProvider = RT.Provider;
