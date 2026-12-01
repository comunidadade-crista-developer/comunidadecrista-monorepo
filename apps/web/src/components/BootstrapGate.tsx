import { useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@/lib/hooks/useAuth';
import { Spinner } from './Spinner';
import { APP_NAME } from '@/lib/constants';

export function BootstrapGate({ children }: { children: ReactNode }) {
  const { bootstrap } = useAuth();
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    bootstrap().finally(() => {
      if (!cancelled) setDone(true);
    });
    return () => {
      cancelled = true;
    };
  }, [bootstrap]);

  if (!done) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[color:var(--color-bg)]">
        <h1 className="font-serif text-[length:var(--fs-2xl)] text-[color:var(--color-primary)]">
          {APP_NAME}
        </h1>
        <Spinner size={20} />
      </div>
    );
  }

  return <>{children}</>;
}