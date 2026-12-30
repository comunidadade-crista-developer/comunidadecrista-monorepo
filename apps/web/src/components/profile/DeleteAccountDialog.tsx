import {
  DELETE_ACCOUNT_CONFIRMATION,
  DeleteAccountRequest,
  type DeletionPostsMode,
} from "@comunidade/shared";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Dialog } from "@/components/Dialog";
import { Input } from "@/components/Input";
import { PasswordField } from "@/components/auth/PasswordField";
import { requestAccountDeletion } from "@/lib/api/account";
import { cleanRecoveryCodeInput } from "@/lib/auth/credentialInput";
import { ApiError } from "@/lib/api/client";
import { clearLocalAuthState } from "@/lib/auth/localSession";
import { getActiveOwnerId } from "@/lib/auth/sessionOwner";
import { tokenStorage, withSessionWrite } from "@/lib/auth/tokenStorage";
import { useOnline } from "@/lib/hooks/useOnline";
import { useOwnedOutbox } from "@/lib/hooks/useOwnedOutbox";
import { useTransientAuthStore } from "@/lib/stores/transientAuthStore";

const errors: Record<string, string> = {
  invalid_credentials: "A credencial de confirmação está incorrecta.",
  validation_error: "Verifica os dados de confirmação.",
  rate_limited: "Demasiadas tentativas. Tenta mais tarde.",
  last_admin: "Não é possível apagar a conta do último administrador.",
  account_changed:
    "A conta ou a sessão mudou. Não repitas o pedido sem confirmar a situação da conta.",
  invalid_token:
    "A sessão já não é válida. Iniciar sessão numa conta em apagamento cancela o pedido durante o prazo permitido.",
  session_expired: "A sessão expirou.",
};

export function DeleteAccountDialog({
  ownerId,
  onClose,
}: {
  ownerId: string;
  onClose: () => void;
}) {
  const [session] = useState(() => tokenStorage.bound());
  const [step, setStep] = useState<1 | 2>(1);
  const [postsMode, setPostsMode] = useState<DeletionPostsMode | "">("");
  const [method, setMethod] = useState<"code" | "password">("code");
  const [confirmation, setConfirmation] = useState("");
  const [credential, setCredential] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const online = useOnline();
  const { ops, isLoading } = useOwnedOutbox();
  const pending = ops.filter(
    (op) =>
      op.status === "pending" ||
      op.status === "syncing" ||
      op.status === "failed",
  ).length;
  // Teclados de telemóvel acrescentam espaços; códigos colados trazem-nos pelo meio.
  const phrase = confirmation.trim();
  const code = cleanRecoveryCodeInput(credential);
  const codeTooLong = method === "code" && code.length > 30;
  const parsed = DeleteAccountRequest.safeParse({
    postsMode,
    confirmation: phrase,
    ...(method === "code" ? { code } : { password: credential }),
  });
  const ready =
    !confirmed &&
    !busy &&
    !uncertain &&
    online &&
    !isLoading &&
    (pending === 0 || acknowledged) &&
    phrase === DELETE_ACCOUNT_CONFIRMATION &&
    parsed.success &&
    !!postsMode;

  useEffect(() => {
    if (step === 2) heading.current?.focus();
  }, [step]);

  async function submit() {
    if (
      submitting.current ||
      confirmed ||
      !ready ||
      !parsed.success ||
      !navigator.onLine
    )
      return;
    if (
      !session ||
      tokenStorage.bound() !== session ||
      getActiveOwnerId() !== ownerId
    ) {
      setError(errors.account_changed ?? "A sessão mudou.");
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError("");
    let accepted = false;
    try {
      const result = await requestAccountDeletion(ownerId, parsed.data);
      accepted = true;
      setConfirmed(true);
      // A resposta já foi validada. Não terminar uma sessão nova, mesmo da mesma conta.
      // O lock só protege as escritas locais; nunca é mantido durante o pedido HTTP.
      await withSessionWrite(() => {
        if (
          tokenStorage.bound() !== session ||
          !tokenStorage.matches(session) ||
          getActiveOwnerId() !== ownerId
        )
          return;
        tokenStorage.clear();
        clearLocalAuthState();
        useTransientAuthStore.getState().setDeletionPurgeAt(result.purgeAt);
      });
    } catch (err) {
      if (accepted) {
        setError(
          "O servidor confirmou o pedido, mas não foi possível terminar a sessão local. Fecha o diálogo e termina a sessão sem repetir o pedido.",
        );
        return;
      }
      if (
        !(err instanceof ApiError) ||
        ![400, 403, 409, 429].includes(err.status) ||
        err.code === "account_changed"
      ) {
        setUncertain(true);
      }
      setError(
        err instanceof ApiError && errors[err.code]
          ? errors[err.code]!
          : "Não foi possível confirmar todo o processo. O servidor pode ter recebido o pedido. Não repitas sem verificar a situação; iniciar sessão durante o prazo permitido cancela um apagamento pendente.",
      );
    } finally {
      setCredential("");
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(value) => {
        if (!value && !submitting.current) onClose();
      }}
      title="Apagar conta"
      description="Escolhe o destino das partilhas e confirma a tua decisão."
    >
      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (step === 2) void submit();
        }}
      >
        <p className="text-sm text-[color:var(--color-text-muted)]">
          Etapa {step} de 2
        </p>
        {step === 1 ? (
          <>
            <p>
              Ao confirmares o pedido, a conta fica desactivada e as sessões
              deixam de poder ser renovadas.
            </p>
            <p>
              Por defeito, tens 30 dias para cancelar o pedido iniciando sessão.
              A data exacta será confirmada pelo servidor.
            </p>
            <fieldset className="flex flex-col gap-2" disabled={busy}>
              <legend className="font-medium mb-2">
                O que desejas fazer com as tuas partilhas?
              </legend>
              <label className="flex items-start gap-2 border rounded-md p-3 cursor-pointer">
                <input
                  type="radio"
                  className="mt-1"
                  name="deletion-posts-mode"
                  value="anonymize"
                  checked={postsMode === "anonymize"}
                  onChange={() => setPostsMode("anonymize")}
                />
                <span>
                  Conservar sem associação à minha conta
                  <span className="block text-sm text-[color:var(--color-text-muted)]">
                    As partilhas ficam sem identificação da conta. O texto
                    poderá continuar a conter informação que escreveste.
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-2 border rounded-md p-3 cursor-pointer">
                <input
                  type="radio"
                  className="mt-1"
                  name="deletion-posts-mode"
                  value="delete"
                  checked={postsMode === "delete"}
                  onChange={() => setPostsMode("delete")}
                />
                <span>
                  Apagar as minhas partilhas
                  <span className="block text-sm text-[color:var(--color-text-muted)]">
                    Ficam ocultas e serão removidas na purga definitiva.
                  </span>
                </span>
              </label>
            </fieldset>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancelar
              </Button>
              <Button
                type="button"
                disabled={!postsMode || !online || isLoading}
                onClick={() => setStep(2)}
              >
                Continuar
              </Button>
            </div>
          </>
        ) : (
          <>
            <h3 ref={heading} tabIndex={-1} className="font-medium">
              Confirma a tua decisão
            </h3>
            <p>
              Destino das partilhas:{" "}
              {postsMode === "delete"
                ? "Apagar"
                : "Conservar sem associação à conta"}
              .
            </p>
            <p className="text-sm">
              Escreve exactamente a frase:{" "}
              <strong>{DELETE_ACCOUNT_CONFIRMATION}</strong>
            </p>
            <Input
              label="Frase de confirmação"
              value={confirmation}
              disabled={busy || confirmed || uncertain}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              onChange={(e) => setConfirmation(e.target.value)}
            />
            <fieldset
              className="flex flex-col gap-2"
              disabled={busy || confirmed || uncertain}
            >
              <legend className="font-medium">Método de confirmação</legend>
              <label className="flex min-h-11 items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="deletion-method"
                  checked={method === "code"}
                  onChange={() => {
                    setMethod("code");
                    setCredential("");
                    setError("");
                  }}
                />{" "}
                Usar código de recuperação
              </label>
              <label className="flex min-h-11 items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="deletion-method"
                  checked={method === "password"}
                  onChange={() => {
                    setMethod("password");
                    setCredential("");
                    setError("");
                  }}
                />{" "}
                Usar palavra-passe actual
              </label>
            </fieldset>
            {method === "code" ? (
              <Input
                label="Código de recuperação"
                type="password"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                error={
                  codeTooLong
                    ? "O código tem um formato inválido. Confere-o e tenta de novo."
                    : undefined
                }
                disabled={busy || confirmed || uncertain}
                value={credential}
                onChange={(e) => setCredential(e.target.value)}
              />
            ) : (
              <PasswordField
                label="Palavra-passe actual"
                autoComplete="current-password"
                maxLength={128}
                disabled={busy || confirmed || uncertain}
                value={credential}
                onChange={(e) => setCredential(e.target.value)}
              />
            )}
            <p className="text-sm text-[color:var(--color-text-muted)]">
              Não partilhes estas credenciais. Não serão guardadas pelo
              formulário.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={busy || confirmed || uncertain}
                onClick={() => {
                  setStep(1);
                  setCredential("");
                  setConfirmation("");
                  setError("");
                }}
              >
                Voltar
              </Button>
              <Button
                type="submit"
                variant="danger"
                className="bg-[#991b1b] text-white"
                loading={busy}
                disabled={!ready || confirmed}
              >
                Solicitar apagamento
              </Button>
            </div>
          </>
        )}
        {!online && (
          <p role="status">
            É necessária uma ligação à Internet. O pedido não será colocado na
            fila.
          </p>
        )}
        {isLoading && <p role="status">A consultar as operações locais…</p>}
        {pending > 0 && (
          <div className="flex flex-col gap-2 text-sm">
            <p role="status">
              {pending}{" "}
              {pending === 1
                ? "operação por sincronizar"
                : "operações por sincronizar"}{" "}
              neste dispositivo. Podes aguardar pela sincronização ou continuar,
              sabendo que essas operações podem perder-se definitivamente.
            </p>
            {step === 2 && (
              <label className="flex items-start gap-2 min-h-11 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={acknowledged}
                  disabled={busy || confirmed || uncertain}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                />{" "}
                Compreendo o risco de perder as operações locais.
              </label>
            )}
          </div>
        )}
        {confirmed && (
          <p role="status">
            O servidor confirmou o pedido. Se a sessão local não terminou, fecha
            o diálogo e termina a sessão.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-[color:var(--color-danger)]">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}
