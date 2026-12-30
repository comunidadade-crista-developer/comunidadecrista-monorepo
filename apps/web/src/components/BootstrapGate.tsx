import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/hooks/useAuth";
import { Spinner } from "./Spinner";
import { tokenStorage, SESSION_KEY } from "@/lib/auth/tokenStorage";
import { clearLocalAuthState } from "@/lib/auth/localSession";
import { APP_NAME } from "@/lib/constants";

export function BootstrapGate({ children }: { children: ReactNode }) {
  const { bootstrap } = useAuth();
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const check = () => {
      const id = tokenStorage.bound();
      if (id && !tokenStorage.matches(id)) clearLocalAuthState();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === SESSION_KEY || event.key === null) check();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", check);
    bootstrap().finally(() => {
      if (!cancelled) setDone(true);
    });
    return () => {
      cancelled = true;
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", check);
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
