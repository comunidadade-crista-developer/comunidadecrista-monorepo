import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  RegisterCredentials,
  RegisterRequest,
  normalizeRegistrationUsername,
} from "@comunidade/shared";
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

const credentialFields = [
  "username",
  "password",
  "passwordConfirmation",
] as const;
const recoveryFields = ["securityQ1", "securityQ2", "securityQ3"] as const;
const fields = [...credentialFields, ...recoveryFields];
type Field = (typeof fields)[number];
type Errors = Partial<Record<Field | "terms", string>>;
type Step = 1 | 2;

const fieldId = (field: Field | "terms") =>
  field === "terms" ? "accept-terms" : `register-${field}`;

function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const toast = useToast();
  const setPendingRecoveryCode = useTransientAuthStore(
    (s) => s.setPendingRecoveryCode,
  );

  const [step, setStep] = useState<Step>(1);
  // Intencionalmente só em memória, sem store persistente, URL ou IndexedDB.
  const [values, setValues] = useState<Record<Field, string>>({
    username: "",
    password: "",
    passwordConfirmation: "",
    securityQ1: "",
    securityQ2: "",
    securityQ3: "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const focusRequest = useRef<string | null>(null);
  const loadingText = useLoadingMessage(submitting);
  const normalizedUsername = normalizeRegistrationUsername(values.username);

  // Esperar pelo commit do React: o campo pode estar na outra etapa.
  useEffect(() => {
    if (submitting || !focusRequest.current) return;
    const target = document.getElementById(focusRequest.current);
    if (target) {
      focusRequest.current = null;
      target.focus();
    }
  }, [step, errors, globalError, submitting]);

  function setField(key: Field, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => {
      const rest = { ...e };
      delete rest[key];
      return rest;
    });
    setGlobalError(null);
  }

  function changeStep(next: Step) {
    focusRequest.current = "register-step-title";
    setGlobalError(null);
    setErrors({});
    setStep(next);
  }

  function showErrors(next: Errors) {
    const first = [...fields, "terms" as const].find((field) => next[field]);
    if (first) {
      setStep(credentialFields.some((field) => field === first) ? 1 : 2);
      focusRequest.current = fieldId(first);
    } else {
      focusRequest.current = "register-global-error";
    }
    setErrors(next);
  }

  function validationErrors(
    issues: readonly { path: PropertyKey[]; message: string }[],
  ): Errors {
    const next: Errors = {};
    for (const issue of issues) {
      const field = fields.find((key) => key === issue.path[0]);
      if (field && !next[field]) next[field] = issue.message;
      if (!field) setGlobalError("Revê os dados introduzidos.");
    }
    return next;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (inFlight.current) return;
    setGlobalError(null);
    const candidate = { ...values, username: normalizedUsername };
    // Consolidar a pré-visualização apenas ao avançar/submeter, não durante a escrita.
    setValues(candidate);

    if (step === 1) {
      const parsed = RegisterCredentials.safeParse(candidate);
      if (!parsed.success) {
        showErrors(validationErrors(parsed.error.issues));
        return;
      }
      changeStep(2);
      return;
    }

    // Revalidar o contrato completo: não confiar apenas na etapa anterior.
    const parsed = RegisterRequest.safeParse(candidate);
    const nextErrors: Errors = parsed.success
      ? {}
      : validationErrors(parsed.error.issues);
    if (!acceptedTerms) {
      nextErrors.terms =
        "Tens de aceitar os Termos e a Política de Privacidade.";
    }
    if (!parsed.success || !acceptedTerms) {
      showErrors(nextErrors);
      return;
    }

    setErrors({});
    inFlight.current = true;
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
      focusRequest.current = "register-global-error";
      if (err instanceof ApiError) {
        if (err.code === "username_taken") {
          showErrors({ username: "Este nome de utilizador já está em uso." });
        } else if (err.code === "password_pwned") {
          showErrors({
            password: "Esta palavra-passe apareceu em fugas conhecidas.",
          });
        } else if (err.status === 429) {
          setGlobalError(
            "Demasiadas tentativas. Tenta novamente daqui a pouco.",
          );
        } else if (err.status === 400) {
          setGlobalError("Os dados não são válidos. Revê as duas etapas.");
        } else {
          setGlobalError("Não foi possível criar a conta.");
        }
      } else {
        setGlobalError(
          "Não foi possível estabelecer ligação. Verifica a Internet e tenta novamente.",
        );
      }
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout requiresOnline>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <ol
          aria-label="Etapas de criação de conta"
          className="grid grid-cols-3 gap-2 text-center text-[length:var(--fs-xs)]"
        >
          {(["A tua conta", "Recuperação", "Código"] as const).map(
            (label, i) => {
              const number = i + 1;
              const current = step === number;
              const complete = step > number;
              return (
                <li
                  key={label}
                  aria-current={current ? "step" : undefined}
                  className="flex flex-col items-center gap-1"
                >
                  <span
                    className={
                      current || complete
                        ? "inline-flex h-7 w-7 items-center justify-center rounded-full bg-[color:var(--color-primary)] text-[color:var(--color-primary-fg)] font-medium"
                        : "inline-flex h-7 w-7 items-center justify-center rounded-full border border-[color:var(--color-border)] text-[color:var(--color-text-muted)]"
                    }
                  >
                    {number}
                  </span>
                  <span
                    className={
                      current
                        ? "font-semibold"
                        : "text-[color:var(--color-text-muted)]"
                    }
                  >
                    {label}
                    {complete && <span className="sr-only"> (concluída)</span>}
                  </span>
                </li>
              );
            },
          )}
        </ol>
        <header className="flex flex-col gap-1">
          <p className="text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
            Etapa {step} de 3
          </p>
          <h2
            id="register-step-title"
            tabIndex={-1}
            className="font-serif text-[length:var(--fs-2xl)]"
          >
            {step === 1 ? "Cria a tua conta" : "Protege o teu acesso"}
          </h2>
        </header>

        {step === 1 ? (
          <>
            <Input
              id={fieldId("username")}
              label="Nome de utilizador"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={values.username}
              onChange={(e) => setField("username", e.target.value)}
              error={errors.username}
              hint="3 a 30 caracteres. Letras, números, ponto, sublinhado (_) e hífen. Os espaços tornam-se hífen."
              disabled={submitting}
              required
            />
            {normalizedUsername && (
              <div className="rounded-[var(--radius-md)] bg-[color:var(--color-surface)] p-3 text-[length:var(--fs-sm)] break-all">
                <p className="text-[color:var(--color-text-muted)]">
                  O teu nome de utilizador será:
                </p>
                <p
                  className="font-medium"
                  data-testid="registration-username-preview"
                >
                  @{normalizedUsername}
                </p>
                <p className="text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
                  A disponibilidade é confirmada ao criar a conta.
                </p>
              </div>
            )}
            <PasswordField
              id={fieldId("password")}
              label="Palavra-passe"
              autoComplete="new-password"
              value={values.password}
              onChange={(e) => setField("password", e.target.value)}
              error={errors.password}
              hint="Mínimo de 8 caracteres. Frases-passe são bem-vindas."
              disabled={submitting}
              required
            />
            <PasswordField
              id={fieldId("passwordConfirmation")}
              label="Confirmar palavra-passe"
              autoComplete="new-password"
              value={values.passwordConfirmation}
              onChange={(e) => setField("passwordConfirmation", e.target.value)}
              error={errors.passwordConfirmation}
              disabled={submitting}
              required
            />
          </>
        ) : (
          <>
            <fieldset className="flex flex-col gap-3">
              <legend className="text-[length:var(--fs-sm)] font-medium mb-2">
                Perguntas de recuperação
              </legend>
              <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
                O código de recuperação é o método recomendado. Estas respostas
                são uma alternativa se o perderes. Escolhe respostas que
                recordes e que não sejam fáceis de adivinhar.
              </p>
              <Input
                id={fieldId("securityQ1")}
                label="Qual a tua cor favorita?"
                autoComplete="off"
                value={values.securityQ1}
                onChange={(e) => setField("securityQ1", e.target.value)}
                error={errors.securityQ1}
                disabled={submitting}
                required
              />
              <Input
                id={fieldId("securityQ2")}
                label="Qual o teu número favorito? (0 a 999)"
                autoComplete="off"
                inputMode="numeric"
                value={values.securityQ2}
                onChange={(e) => setField("securityQ2", e.target.value)}
                error={errors.securityQ2}
                disabled={submitting}
                required
              />
              <Input
                id={fieldId("securityQ3")}
                label="Qual o nome da tua igreja?"
                autoComplete="off"
                value={values.securityQ3}
                onChange={(e) => setField("securityQ3", e.target.value)}
                error={errors.securityQ3}
                hint="Se não pertences a uma igreja, escolhe uma resposta que consigas recordar."
                disabled={submitting}
                required
              />
            </fieldset>
            <div className="border-t border-[color:var(--color-border)] pt-4">
              <TermsAcceptance
                checked={acceptedTerms}
                disabled={submitting}
                error={errors.terms}
                onChange={(checked) => {
                  setAcceptedTerms(checked);
                  setErrors((e) => {
                    const rest = { ...e };
                    delete rest.terms;
                    return rest;
                  });
                }}
              />
            </div>
            <p className="text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]">
              Idade mínima: 13 anos. Ao criar conta confirmas que cumpres este
              requisito.
            </p>
          </>
        )}

        {globalError && (
          <p
            id="register-global-error"
            tabIndex={-1}
            role="alert"
            className="text-[length:var(--fs-sm)] text-[color:var(--color-danger)]"
          >
            {globalError}
          </p>
        )}

        {step === 1 ? (
          <Button type="submit" fullWidth>
            Continuar
          </Button>
        ) : (
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={() => changeStep(1)}
              className="flex-1"
            >
              Voltar
            </Button>
            <Button type="submit" loading={submitting} className="flex-[2]">
              {submitting ? loadingText : "Criar conta"}
            </Button>
          </div>
        )}
        <p className="text-center text-[length:var(--fs-sm)]">
          Já tens conta?{" "}
          {submitting ? (
            <span className="font-medium">Entrar</span>
          ) : (
            <Link to="/login" className="font-medium">
              Entrar
            </Link>
          )}
        </p>
      </form>
    </AuthLayout>
  );
}
