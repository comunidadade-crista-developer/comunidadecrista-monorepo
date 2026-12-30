import type { ReactNode } from "react";
import { WifiOff } from "lucide-react";
import { useOnline } from "@/lib/hooks/useOnline";
import { AuthorCredit } from "./AuthorCredit";

export function AuthLayout({
  children,
  requiresOnline = false,
}: {
  children: ReactNode;
  requiresOnline?: boolean;
}) {
  const online = useOnline();
  return (
    <main
      className="auth-layout bg-[color:var(--color-bg)] flex flex-col items-center justify-center px-4 py-8"
      style={{
        paddingTop: "max(2rem, env(safe-area-inset-top))",
        paddingBottom: "max(2rem, env(safe-area-inset-bottom))",
      }}
    >
      <div className="w-full max-w-md flex flex-col gap-6">
        <div className="flex flex-col items-center gap-2">
          <span
            className="inline-flex items-center justify-center w-14 h-14 rounded-full"
            aria-hidden
          >
            <img src="/favicon.png" alt="" className="w-full h-full" />
          </span>
          <h1 className="font-serif text-[length:var(--fs-2xl)]">
            Comunidade Cristã
          </h1>
        </div>
        {requiresOnline && !online && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-[var(--radius-md)] border border-[color:var(--color-warning)] bg-[color:var(--color-surface-2)] p-3 text-[length:var(--fs-sm)]"
          >
            <WifiOff size={20} aria-hidden className="shrink-0" />
            <p>
              Estás sem ligação à Internet. É necessário estabelecer ligação
              para concluir esta operação.
            </p>
          </div>
        )}
        {children}
        <footer className="text-center text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)] mt-6">
          <AuthorCredit />
        </footer>
      </div>
    </main>
  );
}
