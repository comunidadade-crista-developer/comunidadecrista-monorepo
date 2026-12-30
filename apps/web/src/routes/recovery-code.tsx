import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { RecoveryCodeDisplay } from "@/components/auth/RecoveryCodeDisplay";
import { useToast } from "@/components/Toast";
import { useTransientAuthStore } from "@/lib/stores/transientAuthStore";

export const Route = createFileRoute("/recovery-code")({
  component: RecoveryCodePage,
});

function RecoveryCodePage() {
  const navigate = useNavigate();
  const { pendingRecoveryCode, setPendingRecoveryCode } =
    useTransientAuthStore();

  const toast = useToast();
  // Distinguir «confirmou e continuou» de «o código já não existe (recarregou a página)».
  const continued = useRef(false);
  const notified = useRef(false);

  useEffect(() => {
    if (!pendingRecoveryCode) {
      if (!continued.current && !notified.current) {
        notified.current = true;
        toast.push(
          "info",
          "O código de recuperação já não está disponível. Para receberes um novo, termina a sessão e usa «Recuperar a conta» com as perguntas de segurança.",
          12000,
        );
      }
      navigate({ to: "/home", replace: true });
    }
  }, [pendingRecoveryCode, navigate, toast]);

  if (!pendingRecoveryCode) return null;

  function handleContinue() {
    continued.current = true;
    setPendingRecoveryCode(null);
    navigate({ to: "/home" });
  }

  return (
    <AuthLayout>
      <div className="flex flex-col gap-4">
        <header className="text-center flex flex-col gap-1">
          <h2 className="font-serif text-[length:var(--fs-2xl)]">
            Guarda este código de recuperação
          </h2>
          <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
            É a única forma de recuperar a conta se esqueceres a palavra-passe e
            as respostas às perguntas. Não será mostrado novamente.
          </p>
        </header>

        <RecoveryCodeDisplay
          code={pendingRecoveryCode.code}
          warning={pendingRecoveryCode.warning}
          onContinue={handleContinue}
        />
      </div>
    </AuthLayout>
  );
}
