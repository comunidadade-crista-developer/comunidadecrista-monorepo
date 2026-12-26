import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { RegisterRequest } from "@comunidade/shared";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { TermsAcceptance } from "@/components/legal/TermsAcceptance";
import { useToast } from "@/components/Toast";
import { ApiError } from "@/lib/api/client";
import { useAuth } from "@/lib/hooks/useAuth";
import { useLoadingMessage } from "@/lib/hooks/useLoadingMessage";
import { useTransientAuthStore } from "@/lib/stores/transientAuthStore";

export const Route = createFileRoute("/register")({
  component: RegisterPage,
});

function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const toast = useToast();
  const setPendingRecoveryCode = useTransientAuthStore(
    (s) => s.setPendingRecoveryCode,
  );

  const [values, setValues] = useState({
    username: "",
    password: "",
    passwordConfirmation: "",
    securityQ1: "",
    securityQ2: "",
    securityQ3: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadingText = useLoadingMessage(submitting);

  function setField<K extends keyof typeof values>(key: K, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => {
      if (!(key in e)) return e;
      const rest = { ...e };
      delete rest[key];
      return rest;
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setGlobalError(null);

    if (!acceptedTerms) {
      setGlobalError("Tens de aceitar os Termos e a Política de Privacidade.");
      return;
    }

    const parsed = RegisterRequest.safeParse(values);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        if (issue.path.length === 0) {
          setGlobalError(issue.message);
          continue;
        }
        const key = issue.path.join(".");
        if (!errs[key]) errs[key] = issue.message;
      }
      setErrors(errs);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const result = await register(parsed.data);
      setPendingRecoveryCode({
        code: result.recoveryCode,
        warning: result.recoveryCodeWarning,
      });
      toast.push("success", "Conta criada.");
      navigate({ to: "/recovery-code" });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "username_taken") {
          setErrors({ username: "Este nome já está em uso." });
        } else if (err.code === "password_pwned") {
          setErrors({
            password: "Esta palavra-passe apareceu em fugas conhecidas.",
          });
        } else if (err.status === 429) {
          setGlobalError(
            "Demasiadas tentativas. Tenta novamente daqui a pouco.",
          );
        } else if (err.status === 400) {
          setGlobalError("Os dados não são válidos.");
        } else {
          setGlobalError("Não foi possível criar a conta.");
        }
      } else {
        setGlobalError(
          "Não foi possível estabelecer ligação. Verifica a Internet e tenta novamente.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout requiresOnline>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Input
          label="Nome de utilizador"
          autoComplete="username"
          value={values.username}
          onChange={(e) => setField("username", e.target.value)}
          error={errors.username}
          hint="3 a 30 caracteres. Letras, números, ponto, underscore e hífen."
          disabled={submitting}
          autoFocus
          required
        />

        <PasswordField
          label="Palavra-passe"
          autoComplete="new-password"
          value={values.password}
          onChange={(e) => setField("password", e.target.value)}
          error={errors.password}
          hint="Mínimo 8 caracteres. Frases-passe são bem-vindas."
          disabled={submitting}
          required
        />

        <PasswordField
          label="Confirmar palavra-passe"
          autoComplete="new-password"
          value={values.passwordConfirmation}
          onChange={(e) => setField("passwordConfirmation", e.target.value)}
          error={errors.passwordConfirmation}
          disabled={submitting}
          required
        />

        <fieldset className="flex flex-col gap-2 border-t border-[color:var(--color-border)] pt-4">
          <legend className="text-[length:var(--fs-sm)] font-medium mb-1">
            Perguntas de recuperação
          </legend>
          <p className="text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)] mb-2">
            Serão usadas apenas se perderes o código de recuperação. Escolhe
            respostas que te lembres.
          </p>

          <Input
            label="Qual a tua cor favorita?"
            value={values.securityQ1}
            onChange={(e) => setField("securityQ1", e.target.value)}
            error={errors.securityQ1}
            disabled={submitting}
            required
          />
          <Input
            label="Qual o teu número favorito? (0 a 999)"
            inputMode="numeric"
            value={values.securityQ2}
            onChange={(e) => setField("securityQ2", e.target.value)}
            error={errors.securityQ2}
            disabled={submitting}
            required
          />
          <Input
            label="Qual o nome da tua igreja?"
            value={values.securityQ3}
            onChange={(e) => setField("securityQ3", e.target.value)}
            error={errors.securityQ3}
            disabled={submitting}
            required
          />
        </fieldset>

        <div className="border-t border-[color:var(--color-border)] pt-4">
          <TermsAcceptance
            checked={acceptedTerms}
            onChange={setAcceptedTerms}
          />
        </div>

        <p className="text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
          Idade mínima: 13 anos. Ao criar conta confirmas que cumpres este
          requisito.
        </p>

        {globalError && (
          <p
            role="alert"
            className="text-[length:var(--fs-sm)] text-[color:var(--color-danger)]"
          >
            {globalError}
          </p>
        )}

        <Button type="submit" loading={submitting} fullWidth>
          {submitting ? loadingText : "Criar conta"}
        </Button>

        <p className="text-center text-[length:var(--fs-sm)]">
          Já tens conta?{" "}
          <Link to="/login" className="font-medium">
            Entrar
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
