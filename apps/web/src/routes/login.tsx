import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState, type FormEvent } from "react";
import { LoginRequest } from "@comunidade/shared";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { useToast } from "@/components/Toast";
import { ApiError } from "@/lib/api/client";
import { normalizeUsernameInput } from "@/lib/auth/credentialInput";
import { useAuth } from "@/lib/hooks/useAuth";
import { useLoadingMessage } from "@/lib/hooks/useLoadingMessage";
import { useTransientAuthStore } from "@/lib/stores/transientAuthStore";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const toast = useToast();
  const deletionPurgeAt = useTransientAuthStore((s) => s.deletionPurgeAt);
  const setDeletionPurgeAt = useTransientAuthStore((s) => s.setDeletionPurgeAt);
  const setPendingRecoveryCode = useTransientAuthStore(
    (s) => s.setPendingRecoveryCode,
  );

  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [invalidField, setInvalidField] = useState<
    "username" | "password" | null
  >(null);
  const [submitting, setSubmitting] = useState(false);

  const loadingText = useLoadingMessage(submitting);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInvalidField(null);

    const parsed = LoginRequest.safeParse({
      username: normalizeUsernameInput(username),
      password,
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = issue?.path[0] === "password" ? "password" : "username";
      setError(issue?.message ?? "Dados inválidos");
      setInvalidField(field);
      (field === "password" ? passwordRef : usernameRef).current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res = await login(parsed.data.username, parsed.data.password);

      if (res.accountRestored) {
        toast.push(
          "success",
          "O pedido de apagamento foi cancelado. A tua conta foi reactivada.",
        );
      }
      if (res.pendingRecoveryCancelled) {
        toast.push("info", "Um pedido de recuperação pendente foi cancelado.");
      }

      if (res.recoveryCode) {
        setPendingRecoveryCode({
          code: res.recoveryCode,
          warning: res.recoveryCodeWarning ?? "",
        });
        navigate({ to: "/recovery-code" });
        return;
      }

      navigate({ to: "/home" });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "invalid_credentials") {
          setError("Nome de utilizador ou palavra-passe incorrectos.");
        } else if (err.status === 429) {
          setError("Demasiadas tentativas. Tenta novamente daqui a pouco.");
        } else if (err.code === "recovery_pending") {
          setError(
            "Existe um pedido de recuperação em curso. Faz login com a palavra-passe actual ou aguarda as 24h.",
          );
        } else {
          setError("Não foi possível iniciar sessão.");
        }
      } else {
        setError(
          "Não foi possível estabelecer ligação. Verifica a Internet e tenta novamente.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (deletionPurgeAt) {
    return (
      <AuthLayout>
        <section
          className="flex flex-col gap-4"
          aria-labelledby="deletion-receipt-title"
        >
          <h2 id="deletion-receipt-title" className="font-serif text-xl">
            Pedido de apagamento recebido
          </h2>
          <p>
            A tua conta encontra-se desactivada. As sessões anteriores foram
            invalidadas.
          </p>
          <p>
            Podes cancelar o pedido iniciando sessão com a tua palavra-passe
            antes de{" "}
            <time dateTime={deletionPurgeAt}>
              {new Date(deletionPurgeAt).toLocaleString("pt-PT")}
            </time>
            . Depois desse prazo, a conta poderá ser apagada definitivamente.
          </p>
          <p className="text-sm text-[color:var(--color-text-muted)]">
            O apagamento no servidor não elimina automaticamente os dados locais
            de todos os teus dispositivos.
          </p>
          <Button fullWidth onClick={() => setDeletionPurgeAt(null)}>
            Voltar ao início de sessão
          </Button>
        </section>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout requiresOnline>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Input
          ref={usernameRef}
          label="Nome de utilizador"
          autoComplete="username"
          aria-invalid={invalidField === "username" || undefined}
          aria-describedby={
            invalidField === "username" ? "login-error" : undefined
          }
          autoCapitalize="none"
          spellCheck={false}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          disabled={submitting}
          required
        />
        <PasswordField
          ref={passwordRef}
          label="Palavra-passe"
          autoComplete="current-password"
          aria-invalid={invalidField === "password" || undefined}
          aria-describedby={
            invalidField === "password" ? "login-error" : undefined
          }
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={submitting}
          required
        />

        {error && (
          <p
            id="login-error"
            role="alert"
            className="text-[length:var(--fs-sm)] text-[color:var(--color-danger)]"
          >
            {error}
          </p>
        )}

        <Button type="submit" loading={submitting} fullWidth>
          {submitting ? loadingText : "Entrar"}
        </Button>

        <div className="flex flex-col items-center gap-2 text-[length:var(--fs-sm)]">
          <Link to="/recover">Esqueceste a palavra-passe?</Link>
          <Link to="/auth-help">Precisas de ajuda?</Link>
          <p>
            Ainda não tens conta?{" "}
            <Link to="/register" className="font-medium">
              Criar conta
            </Link>
          </p>
        </div>
      </form>
    </AuthLayout>
  );
}
