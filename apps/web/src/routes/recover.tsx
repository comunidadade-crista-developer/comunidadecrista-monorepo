import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { RecoverResetRequest } from "@comunidade/shared";
import type { RecoverResetResponse } from "@comunidade/shared";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { PasswordField } from "@/components/auth/PasswordField";
import { RecoveryCodeDisplay } from "@/components/auth/RecoveryCodeDisplay";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { ApiError } from "@/lib/api/client";
import * as authApi from "@/lib/api/auth";
import {
  cleanRecoveryCodeInput,
  normalizeUsernameInput,
} from "@/lib/auth/credentialInput";
import { useLoadingMessage } from "@/lib/hooks/useLoadingMessage";

export const Route = createFileRoute("/recover")({
  component: RecoverPage,
});

/** Limite do esquema da API (`RecoverVerifyRequest.code`), aplicado depois de limpar o texto. */
const RECOVERY_CODE_INPUT_MAX = 30;

type Step = "identify" | "lookup" | "found" | "verify" | "reset" | "done";
type Mode = "code" | "questions";

function RecoverPage() {
  const [step, setStep] = useState<Step>("identify");
  const [username, setUsername] = useState("");
  const [mode, setMode] = useState<Mode>("code");
  const [recoverySession, setRecoverySession] = useState<string | null>(null);
  const [result, setResult] = useState<RecoverResetResponse | null>(null);

  if (step === "identify") {
    return (
      <IdentifyStep
        initialUsername={username}
        initialMode={mode}
        onForgot={() => setStep("lookup")}
        onNext={(u, m) => {
          setUsername(u);
          setMode(m);
          setStep("verify");
        }}
      />
    );
  }

  if (step === "lookup") {
    return (
      <LookupStep
        onBack={() => setStep("identify")}
        onSuccess={(name, session) => {
          setUsername(name);
          setMode("code");
          setRecoverySession(session);
          setStep("found");
        }}
      />
    );
  }

  if (step === "found") {
    return (
      <FoundStep
        username={username}
        onReset={() => setStep("reset")}
        onBack={() => {
          setRecoverySession(null);
          setStep("identify");
        }}
      />
    );
  }

  if (step === "verify") {
    return (
      <VerifyStep
        username={username}
        mode={mode}
        onBack={() => setStep("identify")}
        onSuccess={(session) => {
          setRecoverySession(session);
          setStep("reset");
        }}
      />
    );
  }

  if (step === "reset" && recoverySession) {
    return (
      <ResetStep
        recoverySession={recoverySession}
        onRestart={() => {
          setRecoverySession(null);
          setStep("identify");
        }}
        onSuccess={(res) => {
          setRecoverySession(null);
          setResult(res);
          setStep("done");
        }}
      />
    );
  }

  if (step === "done" && result) {
    return <DoneStep result={result} />;
  }

  return null;
}

function IdentifyStep({
  initialUsername,
  initialMode,
  onForgot,
  onNext,
}: {
  initialUsername: string;
  initialMode: Mode;
  onForgot: () => void;
  onNext: (username: string, mode: Mode) => void;
}) {
  const [username, setUsername] = useState(initialUsername);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const normalized = normalizeUsernameInput(username);
    if (normalized.length < 3) {
      setError("Indica o nome de utilizador.");
      return;
    }
    setError(null);
    onNext(normalized, mode);
  }

  return (
    <AuthLayout requiresOnline>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <header className="flex flex-col gap-1">
          <h2 className="font-serif text-[length:var(--fs-2xl)]">
            Recuperar a conta
          </h2>
          <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
            Escolhe como queres validar a tua identidade.
          </p>
        </header>

        <Input
          label="Nome de utilizador"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          disabled={false}
          autoFocus
          required
        />

        <button
          type="button"
          onClick={onForgot}
          className="min-h-11 text-left text-[length:var(--fs-sm)] underline"
        >
          Esqueceste-te do nome de utilizador?
        </button>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-[length:var(--fs-sm)] font-medium mb-1">
            Método
          </legend>
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="radio"
              checked={mode === "code"}
              onChange={() => setMode("code")}
              className="mt-1 accent-[color:var(--color-primary)]"
            />
            <span className="text-[length:var(--fs-sm)]">
              Código de recuperação{" "}
              <span className="text-[color:var(--color-text-muted)]">
                (recomendado)
              </span>
            </span>
          </label>
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="radio"
              checked={mode === "questions"}
              onChange={() => setMode("questions")}
              className="mt-1 accent-[color:var(--color-primary)]"
            />
            <span className="text-[length:var(--fs-sm)]">
              Perguntas de segurança
            </span>
          </label>
        </fieldset>

        {error && (
          <p
            role="alert"
            className="text-[length:var(--fs-sm)] text-[color:var(--color-danger)]"
          >
            {error}
          </p>
        )}

        <Button type="submit" fullWidth>
          Continuar
        </Button>

        <p className="text-center text-[length:var(--fs-sm)]">
          <Link to="/login">Voltar ao login</Link>
        </p>
      </form>
    </AuthLayout>
  );
}

function LookupStep({
  onBack,
  onSuccess,
}: {
  onBack: () => void;
  onSuccess: (username: string, session: string) => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy.current) return;
    const cleaned = cleanRecoveryCodeInput(code);
    if (!cleaned) {
      setError("Indica o código de recuperação.");
      return;
    }
    if (cleaned.length > RECOVERY_CODE_INPUT_MAX) {
      setError("O código tem um formato inválido. Confere-o e tenta de novo.");
      return;
    }
    busy.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const result = await authApi.recoverVerify({
        mode: "code",
        code: cleaned,
      });
      if (!result.username) {
        setError("Não foi possível recuperar o nome de utilizador.");
        return;
      }
      setCode("");
      onSuccess(result.username, result.recoverySession);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 429
            ? "Demasiadas tentativas. Tenta novamente daqui a pouco."
            : err.status === 400
              ? "O código tem um formato inválido. Confere-o e tenta de novo."
              : "Não foi possível recuperar o nome de utilizador com este código. Se a conta for antiga, tenta recuperar com o nome de utilizador."
          : "Não foi possível estabelecer ligação. Verifica a Internet e tenta novamente.",
      );
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout requiresOnline>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <h2
          ref={heading}
          tabIndex={-1}
          className="font-serif text-[length:var(--fs-2xl)]"
        >
          Recuperar nome de utilizador
        </h2>
        <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
          Introduz o código que guardaste ao criar ou recuperar a conta. Algumas
          contas antigas ainda necessitam do nome de utilizador.
        </p>
        <Input
          label="Código de recuperação"
          placeholder="XXXX-XXXX-XXXX-XXXX"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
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
        <Button type="submit" fullWidth loading={submitting}>
          Recuperar nome de utilizador
        </Button>
        <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
          Nunca partilhes o código, nem com a equipa de apoio.
        </p>
        <button
          type="button"
          disabled={submitting}
          onClick={onBack}
          className="min-h-11 underline"
        >
          Voltar
        </button>
      </form>
    </AuthLayout>
  );
}

function FoundStep({
  username,
  onReset,
  onBack,
}: {
  username: string;
  onReset: () => void;
  onBack: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <AuthLayout>
      <div className="flex flex-col gap-4">
        <h2
          ref={heading}
          tabIndex={-1}
          className="font-serif text-[length:var(--fs-2xl)]"
        >
          Encontrámos a tua conta
        </h2>
        <p>
          O teu nome de utilizador:{" "}
          <strong className="break-all">{username}</strong>
        </p>
        <Link
          to="/login"
          className="flex min-h-11 items-center justify-center rounded-[var(--radius-md)] bg-[color:var(--color-primary)] px-4 font-medium text-[color:var(--color-primary-fg)]"
        >
          Iniciar sessão
        </Link>
        <Button
          variant="secondary"
          onClick={onReset}
          fullWidth
          className="border-[color:var(--color-primary)] text-[color:var(--color-primary)]"
        >
          Redefinir palavra-passe
        </Button>
        <button type="button" onClick={onBack} className="min-h-11 underline">
          Voltar
        </button>
      </div>
    </AuthLayout>
  );
}

function VerifyStep({
  username,
  mode,
  onBack,
  onSuccess,
}: {
  username: string;
  mode: Mode;
  onBack: () => void;
  onSuccess: (recoverySession: string) => void;
}) {
  const [code, setCode] = useState("");
  const [answers, setAnswers] = useState({ q1: "", q2: "", q3: "" });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const loadingText = useLoadingMessage(submitting);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const cleaned = cleanRecoveryCodeInput(code);
    if (mode === "code" && cleaned.length === 0) {
      setError("Insere o código de recuperação.");
      return;
    }
    if (mode === "code" && cleaned.length > RECOVERY_CODE_INPUT_MAX) {
      setError("O código tem um formato inválido. Confere-o e tenta de novo.");
      return;
    }

    setSubmitting(true);
    try {
      const res =
        mode === "code"
          ? await authApi.recoverVerify({
              mode: "code",
              username,
              code: cleaned,
            })
          : await authApi.recoverVerify({
              mode: "questions",
              username,
              answer1: answers.q1,
              answer2: answers.q2,
              answer3: answers.q3,
            });
      onSuccess(res.recoverySession);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "invalid_recovery") {
          setError("Dados incorrectos.");
        } else if (err.status === 429) {
          setError("Demasiadas tentativas. Tenta novamente daqui a pouco.");
        } else if (err.status === 400) {
          setError(
            mode === "code"
              ? "O código tem um formato inválido. Confere-o e tenta de novo."
              : "Revê as respostas: algum campo tem um formato inválido.",
          );
        } else {
          setError("Não foi possível validar.");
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

  return (
    <AuthLayout requiresOnline>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <header className="flex flex-col gap-1">
          <h2 className="font-serif text-[length:var(--fs-2xl)]">
            {mode === "code"
              ? "Código de recuperação"
              : "Perguntas de segurança"}
          </h2>
          <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
            Para <strong>{username}</strong>.
          </p>
        </header>

        {mode === "code" ? (
          <Input
            label="Código de recuperação"
            placeholder="XXXX-XXXX-XXXX-XXXX"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            disabled={submitting}
            autoFocus
            required
          />
        ) : (
          <>
            <Input
              label="Cor favorita"
              value={answers.q1}
              onChange={(e) =>
                setAnswers((a) => ({ ...a, q1: e.target.value }))
              }
              disabled={submitting}
              autoFocus
              required
            />
            <Input
              label="Número favorito"
              inputMode="numeric"
              value={answers.q2}
              onChange={(e) =>
                setAnswers((a) => ({ ...a, q2: e.target.value }))
              }
              disabled={submitting}
              required
            />
            <Input
              label="Nome da igreja"
              value={answers.q3}
              onChange={(e) =>
                setAnswers((a) => ({ ...a, q3: e.target.value }))
              }
              disabled={submitting}
              required
            />
          </>
        )}

        {error && (
          <p
            role="alert"
            className="text-[length:var(--fs-sm)] text-[color:var(--color-danger)]"
          >
            {error}
          </p>
        )}

        <Button type="submit" loading={submitting} fullWidth>
          {submitting ? loadingText : "Continuar"}
        </Button>

        <button
          type="button"
          onClick={onBack}
          disabled={submitting}
          className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)] underline"
        >
          Voltar
        </button>
      </form>
    </AuthLayout>
  );
}

// ---- Step: Reset ----

/** As mensagens do esquema partilhado começam em minúscula; mostrar como frase. */
function sentence(message: string): string {
  const text = message.charAt(0).toUpperCase() + message.slice(1);
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

function ResetStep({
  recoverySession,
  onRestart,
  onSuccess,
}: {
  recoverySession: string;
  onRestart: () => void;
  onSuccess: (result: RecoverResetResponse) => void;
}) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const loadingText = useLoadingMessage(submitting);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    // Mesmo contrato da API: comprimento, palavras-passe comuns e confirmação.
    const parsed = RecoverResetRequest.safeParse({
      recoverySession,
      newPassword,
      newPasswordConfirmation: confirmation,
    });
    if (!parsed.success) {
      setError(sentence(parsed.error.issues[0]?.message ?? "Dados inválidos"));
      return;
    }

    setSubmitting(true);
    try {
      const res = await authApi.recoverReset({
        recoverySession,
        newPassword,
        newPasswordConfirmation: confirmation,
      });
      onSuccess(res);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "invalid_recovery_session") {
          setError("A sessão de recuperação expirou. Recomeça o processo.");
        } else if (err.status === 429) {
          setError("Demasiadas tentativas. Tenta novamente daqui a pouco.");
        } else if (err.status === 400) {
          setError(
            "A palavra-passe não cumpre os requisitos. Escolhe outra e tenta de novo.",
          );
        } else if (err.status === 409) {
          setError("A conta mudou entretanto. Recomeça a recuperação.");
        } else {
          setError("Não foi possível aplicar a nova palavra-passe.");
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

  return (
    <AuthLayout requiresOnline>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <header className="flex flex-col gap-1">
          <h2 className="font-serif text-[length:var(--fs-2xl)]">
            Nova palavra-passe
          </h2>
        </header>

        <PasswordField
          label="Nova palavra-passe"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          hint="Mínimo 8 caracteres."
          disabled={submitting}
          autoFocus
          required
        />
        <PasswordField
          label="Confirmar nova palavra-passe"
          autoComplete="new-password"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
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
          {submitting ? loadingText : "Aplicar"}
        </Button>
        <button
          type="button"
          onClick={onRestart}
          disabled={submitting}
          className="min-h-11 underline text-[length:var(--fs-sm)]"
        >
          Recomeçar recuperação
        </button>
      </form>
    </AuthLayout>
  );
}

function DoneStep({ result }: { result: RecoverResetResponse }) {
  const navigate = useNavigate();

  if (result.status === "completed") {
    return (
      <AuthLayout>
        <div className="flex flex-col gap-4">
          <header className="text-center flex flex-col gap-1">
            <h2 className="font-serif text-[length:var(--fs-2xl)]">
              Palavra-passe alterada
            </h2>
            <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
              O teu código de recuperação foi regenerado. Guarda-o.
            </p>
          </header>

          {result.recoveryCode && result.recoveryCodeWarning && (
            <RecoveryCodeDisplay
              code={result.recoveryCode}
              warning={result.recoveryCodeWarning}
              onContinue={() => navigate({ to: "/login" })}
            />
          )}
        </div>
      </AuthLayout>
    );
  }

  const effectiveAt = result.effectiveAt
    ? new Date(result.effectiveAt).toLocaleString("pt-PT", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "24 horas";

  return (
    <AuthLayout>
      <div className="flex flex-col gap-4">
        <header className="flex flex-col gap-1">
          <h2 className="font-serif text-[length:var(--fs-2xl)]">
            Pedido registado
          </h2>
        </header>

        <div className="rounded-[var(--radius-md)] border border-[color:var(--color-warning)] bg-[color:var(--color-surface-2)] p-4 text-[length:var(--fs-sm)] flex flex-col gap-2">
          <p>
            A tua nova palavra-passe será aplicada em{" "}
            <strong>{effectiveAt}</strong>.
          </p>
          <p>
            Durante as próximas 24 horas podes cancelar este pedido fazendo
            login com a palavra-passe actual. Se alguém tentou recuperar a tua
            conta sem autorização, é isso que deves fazer.
          </p>
        </div>

        <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
          Após o prazo, receberás um novo código de recuperação no próximo
          login.
        </p>

        <Button onClick={() => navigate({ to: "/login" })} fullWidth>
          Ir para o login
        </Button>
      </div>
    </AuthLayout>
  );
}
