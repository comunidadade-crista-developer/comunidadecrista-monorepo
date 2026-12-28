import { ShieldCheck, WifiOff } from "lucide-react";
import { Link, Navigate } from "@tanstack/react-router";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { verifyAdminSession } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { useAuth } from "@/lib/hooks/useAuth";
import { useOnline } from "@/lib/hooks/useOnline";
import { accessTokenSubject, getActiveOwnerId } from "@/lib/auth/sessionOwner";
import { tokenStorage, withSessionWrite } from "@/lib/auth/tokenStorage";
import { authCache } from "@/lib/auth/authCache";
import { useAuthStore } from "@/lib/stores/authStore";
import { AdminQueryScope } from "./AdminQueryScope";

type Access = "checking" | "ready" | "forbidden" | "error";

export function AdminAccess({ children }: { children: ReactNode }) {
  const { status, user, isAdmin } = useAuth();
  const online = useOnline();
  if (status === "idle" || status === "loading") return null;
  if (status === "unauthenticated") return <Navigate to="/login" replace />;
  if (!user || !isAdmin) return <Navigate to="/home" replace />;
  if (!online)
    return (
      <AccessMessage
        offline
        message="A administração não está disponível sem ligação à Internet. Volta a ligar-te para continuar."
      />
    );
  return (
    <VerifyAccess
      key={tokenStorage.bound()}
      ownerId={user.id}
      session={tokenStorage.bound()}
    >
      {children}
    </VerifyAccess>
  );
}

function AccessMessage({
  message,
  retry,
  offline = false,
}: {
  message: string;
  retry?: () => void;
  offline?: boolean;
}) {
  return (
    <main className="max-w-lg mx-auto min-h-[70dvh] p-6 flex flex-col justify-center items-center text-center gap-4">
      {offline ? (
        <WifiOff aria-hidden size={40} />
      ) : (
        <ShieldCheck aria-hidden size={40} />
      )}
      <h1 className="font-serif text-2xl">Administração</h1>
      <p role="status">{message}</p>
      {retry && (
        <button type="button" className="underline min-h-11" onClick={retry}>
          Tentar novamente
        </button>
      )}
      <Link to="/profile" className="underline min-h-11">
        Voltar à comunidade
      </Link>
    </main>
  );
}

function VerifyAccess({
  ownerId,
  session,
  children,
}: {
  ownerId: string;
  session: string | null;
  children: ReactNode;
}) {
  const [access, setAccess] = useState<Access>("checking");
  const [attempt, setAttempt] = useState(0);
  const denied = useRef(false);
  const denyAccess = useCallback(
    (error: ApiError) => {
      if (
        !session ||
        tokenStorage.bound() !== session ||
        getActiveOwnerId() !== ownerId
      )
        return;
      denied.current = true;
      setAccess("forbidden");
      if (error.status === 403) {
        void withSessionWrite(() => {
          if (
            tokenStorage.bound() !== session ||
            !tokenStorage.matches(session) ||
            getActiveOwnerId() !== ownerId
          )
            return;
          const state = useAuthStore.getState();
          if (state.user?.id === ownerId) {
            const user = { ...state.user, role: "user" as const };
            authCache.set(user);
            state.setAuthenticated(user, state.accessToken ?? "");
          }
        }).catch(() => {});
      }
    },
    [ownerId, session],
  );
  useEffect(() => {
    let disposed = false;
    let active: AbortController | undefined;
    const verify = async () => {
      if (disposed || active || denied.current) return;
      const controller = new AbortController();
      active = controller;
      const timeout = window.setTimeout(() => controller.abort(), 12_000);
      try {
        await verifyAdminSession(ownerId, controller.signal);
        if (denied.current) return;
        if (
          !disposed &&
          !controller.signal.aborted &&
          getActiveOwnerId() === ownerId &&
          navigator.onLine
        )
          setAccess("ready");
        else if (!disposed) setAccess("error");
      } catch (error) {
        if (disposed || denied.current) return;
        if (
          error instanceof ApiError &&
          (error.status === 403 || error.status === 401)
        ) {
          denyAccess(error);
        } else setAccess("error");
      } finally {
        window.clearTimeout(timeout);
        active = undefined;
      }
    };
    void verify();
    const interval = window.setInterval(() => {
      if (!document.hidden) void verify();
    }, 30_000);
    const onFocus = () => {
      if (!document.hidden) void verify();
    };
    const onStorage = (event: StorageEvent) => {
      if (
        event.key !== null &&
        event.key !== "cc:user" &&
        event.key !== "cc:access"
      )
        return;
      if (
        getActiveOwnerId() !== ownerId ||
        accessTokenSubject(localStorage.getItem("cc:access")) !== ownerId
      ) {
        active?.abort();
        setAccess("error");
      } else void verify();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      disposed = true;
      active?.abort();
      window.clearInterval(interval);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [ownerId, attempt, denyAccess]);
  if (access === "forbidden") return <Navigate to="/home" replace />;
  if (access === "checking")
    return <AccessMessage message="A verificar permissões administrativas…" />;
  if (access === "error")
    return (
      <AccessMessage
        message="Não foi possível confirmar o acesso administrativo."
        retry={() => {
          setAccess("checking");
          setAttempt((n) => n + 1);
        }}
      />
    );
  return <AdminQueryScope onDenied={denyAccess}>{children}</AdminQueryScope>;
}
