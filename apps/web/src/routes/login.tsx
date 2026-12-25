import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { LoginRequest } from "@comunidade/shared";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { useToast } from "@/components/Toast";
import { ApiError } from "@/lib/api/client";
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
  const setPendingRecoveryCode = useTransientAuthStore(
    (s) => s.setPendingRecoveryCode,
  );

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadingText = useLoadingMessage(submitting);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = LoginRequest.safeParse({ username, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Dados inválidos");
      return;
    }

    setSubmitting(true);
    try {
      const res = await login(parsed.data.username, parsed.data.password);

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
        setError("Não foi possível contactar o servidor.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Input
          label="Nome de utilizador"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          disabled={submitting}
          autoFocus
          required
        />
        <PasswordField
          label="Palavra-passe"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={submitting}
          required
        />

        {error && (
          <p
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
          <Link to="/support">Precisas de ajuda?</Link>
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
