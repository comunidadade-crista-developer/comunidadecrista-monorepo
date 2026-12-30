import * as RDX from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
}: DialogProps) {
  return (
    <RDX.Root open={open} onOpenChange={onOpenChange}>
      <RDX.Portal>
        <RDX.Overlay className="fixed inset-0 bg-black/40 animate-fade-in z-40" />
        <RDX.Content
          className={cn(
            "fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50",
            "w-[min(92vw,32rem)] max-h-[85vh] overflow-y-auto",
            "bg-[color:var(--color-surface)] rounded-[var(--radius-lg)] p-5 shadow-[var(--shadow-lg)] animate-slide-up",
          )}
        >
          <RDX.Title className="text-[length:var(--fs-xl)] font-semibold">
            {title}
          </RDX.Title>
          {description && (
            <RDX.Description className="mt-1 text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
              {description}
            </RDX.Description>
          )}
          <div className="mt-4">{children}</div>
          {footer && (
            <div className="mt-5 flex justify-end gap-2">{footer}</div>
          )}
          <RDX.Close asChild>
            <button
              className="absolute top-3 right-3 p-1 rounded-[var(--radius-sm)] hover:bg-[color:var(--color-surface-2)]"
              aria-label="Fechar"
            >
              <X size={16} aria-hidden />
            </button>
          </RDX.Close>
        </RDX.Content>
      </RDX.Portal>
    </RDX.Root>
  );
}
