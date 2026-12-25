import {
  ChangePasswordRequest,
  containsUsername,
  PASSWORD_MESSAGES,
} from "@comunidade/shared";
import { useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Dialog } from "@/components/Dialog";
import { PasswordField } from "@/components/auth/PasswordField";
import { useToast } from "@/components/Toast";
import { ApiError } from "@/lib/api/client";
import { useChangePassword } from "@/lib/hooks/mutations/useChangePassword";
import { useOnline } from "@/lib/hooks/useOnline";

const errors: Record<string, string> = {
  invalid_credentials: "A palavra-passe actual está incorrecta.",
  validation_error: "A nova palavra-passe não respeita as regras de segurança.",
  rate_limited: "Demasiadas tentativas. Tenta mais tarde.",
  account_changed: "A conta mudou. Volta a abrir o formulário.",
  account_inactive: "A conta está inactiva.",
  session_expired: "A sessão expirou. Inicia sessão novamente.",
};

export function ChangePasswordDialog({
  ownerId,
  username,
  onClose,
}: {
  ownerId: string;
  username: string;
  onClose: () => void;
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordConfirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const online = useOnline();
  const save = useChangePassword();
  const toast = useToast();
  const parsed = ChangePasswordRequest.safeParse({
    currentPassword,
    newPassword,
    newPasswordConfirmation,
  });
  const containsName = containsUsername(newPassword, username);
  const fieldError = (field: string) =>
    parsed.success
      ? undefined
      : parsed.error.issues.find((issue) => issue.path[0] === field)?.message;

  async function submit() {
    if (submitting.current || !online || !parsed.success || containsName)
      return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await save(ownerId, parsed.data);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
      toast.push(
        "success",
        "Palavra-passe alterada. Inicia sessão com a nova palavra-passe.",
        8000,
      );
      onClose();
    } catch (err) {
      setCurrentPassword("");
      const message = err instanceof ApiError ? errors[err.code] : undefined;

      setError(
        message ??
          "Não foi possível confirmar a alteração. Verifica a ligação e tenta iniciar sessão com a nova palavra-passe antes de repetir.",
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
      title="Alterar palavra-passe"
      description="Confirma a palavra-passe actual. Após a alteração, terás de iniciar sessão novamente."
    >
      <form
        className="flex flex-col gap-3"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <PasswordField
          label="Palavra-passe actual"
          autoComplete="current-password"
          value={currentPassword}
          maxLength={128}
          disabled={busy}
          onChange={(e) => {
            setCurrentPassword(e.target.value);
            setError("");
          }}
        />
        <PasswordField
          label="Nova palavra-passe"
          autoComplete="new-password"
          value={newPassword}
          maxLength={128}
          disabled={busy}
          onChange={(e) => setNewPassword(e.target.value)}
          hint="8–128 caracteres. Usa uma frase-passe que não contenha o teu nome de utilizador."
          error={
            newPassword
              ? containsName
                ? PASSWORD_MESSAGES.containsUsername
                : fieldError("newPassword")
              : undefined
          }
        />
        <PasswordField
          label="Confirmar nova palavra-passe"
          autoComplete="new-password"
          value={newPasswordConfirmation}
          maxLength={128}
          disabled={busy}
          onChange={(e) => setConfirmation(e.target.value)}
          error={
            newPasswordConfirmation
              ? fieldError("newPasswordConfirmation")
              : undefined
          }
        />
        <p className="text-sm text-[color:var(--color-text-muted)]">
          As sessões deixam de poder ser renovadas. Noutros dispositivos, o
          acesso pode continuar até expirar a sessão actual. O teu progresso e
          as operações por sincronizar permanecem neste dispositivo.
        </p>
        {!online && <p role="status">É necessária uma ligação à internet.</p>}
        {error && (
          <p role="alert" className="text-[color:var(--color-danger)] text-sm">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={onClose}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            loading={busy}
            disabled={!online || !parsed.success || containsName}
          >
            Guardar alteração
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
