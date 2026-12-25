import { X } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export type ToastTone = "info" | "success" | "error";

export interface ToastItem {
  id: string;
  tone: ToastTone;
  message: string;
  durationMs?: number;
}

interface ToastContextValue {
  push: (tone: ToastTone, message: string, durationMs?: number) => void;
}

import { createContext, useContext } from "react";

const ToastContext = createContext<ToastContextValue | null>(null);

const tones: Record<ToastTone, string> = {
  info: "bg-[color:var(--color-info)] text-white",
  success: "bg-[color:var(--color-success)] text-white",
  error: "bg-[color:var(--color-danger)] text-white",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const push = useCallback(
    (tone: ToastTone, message: string, durationMs = 4000) => {
      const id = crypto.randomUUID();
      setItems((prev) => [...prev, { id, tone, message, durationMs }]);
    },
    [],
  );

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div
        className="fixed inset-x-0 bottom-[calc(var(--navbar-h)+var(--space-3))] md:bottom-[var(--space-4)] z-50 flex flex-col items-center gap-2 pointer-events-none px-4"
        role="region"
        aria-live="polite"
        aria-label="Notificações"
      >
        {items.map((item) => (
          <ToastBody key={item.id} item={item} onDone={() => remove(item.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastBody({ item, onDone }: { item: ToastItem; onDone: () => void }) {
  useEffect(() => {
    const id = setTimeout(onDone, item.durationMs ?? 4000);
    return () => clearTimeout(id);
  }, [item.durationMs, onDone]);

  return (
    <div
      className={cn(
        "pointer-events-auto flex items-center gap-3 rounded-[var(--radius-md)] px-4 py-2 shadow-[var(--shadow-md)] animate-slide-up max-w-md w-full",
        tones[item.tone],
      )}
    >
      <span className="flex-1 text-[length:var(--fs-sm)]">{item.message}</span>
      <button
        aria-label="Fechar notificação"
        onClick={onDone}
        className="p-1 rounded-[var(--radius-sm)] hover:bg-white/10"
      >
        <X size={14} aria-hidden />
      </button>
    </div>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx)
    throw new Error("useToast deve ser usado dentro de <ToastProvider>");
  return ctx;
}
