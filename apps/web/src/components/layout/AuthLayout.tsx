import type { ReactNode } from 'react';

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className="min-h-screen bg-[color:var(--color-bg)] flex flex-col items-center justify-center px-4 py-8"
      style={{ paddingTop: 'max(2rem, env(safe-area-inset-top))' }}
    >
      <div className="w-full max-w-md flex flex-col gap-6">
        <div className="flex flex-col items-center gap-2">
          <span
            className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-[color:var(--color-primary)] text-[color:var(--color-primary-fg)] text-[length:var(--fs-xl)] font-semibold"
            aria-hidden
          >
            ✝
          </span>
          <h1 className="font-serif text-[length:var(--fs-2xl)]">Comunidade Cristã</h1>
        </div>
        {children}
        <footer className="text-center text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)] mt-6">
          Por Gekko Dreamers
        </footer>
      </div>
    </div>
  );
}