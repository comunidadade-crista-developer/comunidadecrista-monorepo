import {
  ChangeUsernameRequest,
  normalizeRegistrationUsername,
} from "@comunidade/shared";
import { useRef, useState } from "react";
import { ApiError } from "@/lib/api/client";
import { useChangeUsername } from "@/lib/hooks/mutations/useChangeUsername";
import { useOnline } from "@/lib/hooks/useOnline";
import { Button } from "@/components/Button";
import { Dialog } from "@/components/Dialog";
import { Input } from "@/components/Input";
import { useToast } from "@/components/Toast";

const errors: Record<string, string> = {
  username_taken: "Este nome de utilizador já está em uso.",
  invalid_credentials: "A palavra-passe está incorrecta.",
  rate_limited: "Demasiadas tentativas. Tenta mais tarde.",
  account_changed: "A conta mudou. Volta a abrir o formulário.",
  account_inactive: "A conta está inactiva.",
  session_expired: "A sessão expirou. Inicia sessão novamente.",
};

export function ChangeUsernameDialog({
  ownerId,
  currentUsername,
  onClose,
}: {
  ownerId: string;
  currentUsername: string;
  onClose: () => void;
}) {
  const [username, setUsername] = useState(currentUsername);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const online = useOnline();
  const save = useChangeUsername();
  const toast = useToast();
  // Mesma normalização do registo: espaços viram hífen e o nome fica em minúsculas.
  const normalized = normalizeRegistrationUsername(username);
  // Não renomear sem intenção contas antigas com maiúsculas.
  const unchanged =
    username.trim() === currentUsername || normalized === currentUsername;
  const parsed = ChangeUsernameRequest.safeParse({
    username: normalized,
    password,
  });
  async function submit() {
    if (submitting.current || !online || !parsed.success || unchanged) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await save(ownerId, parsed.data);
      setPassword("");
      toast.push("success", "Nome de utilizador actualizado com sucesso.");
      onClose();
    } catch (err) {
      setPassword("");
      setError(
        err instanceof ApiError
          ? (errors[err.code] ??
              "Não foi possível alterar o nome. Tenta novamente.")
          : "Não foi possível confirmar a alteração. Verifica a ligação e o teu perfil.",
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
      title="Alterar nome de utilizador"
      description="O novo nome será apresentado nas tuas partilhas. Confirma com a tua palavra-passe actual."
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Input
          label="Novo nome de utilizador"
          autoComplete="username"
          value={username}
          maxLength={30}
          disabled={busy}
          onChange={(e) => setUsername(e.target.value)}
          hint={
            !unchanged && normalized !== username
              ? `Será guardado como «${normalized}».`
              : "3–30 caracteres: letras, números, ponto, hífen ou underscore."
          }
          error={
            !parsed.success
              ? parsed.error.issues.find(
                  (issue) => issue.path[0] === "username",
                )?.message
              : undefined
          }
        />
        <Input
          label="Palavra-passe actual"
          type="password"
          autoComplete="current-password"
          value={password}
          maxLength={128}
          disabled={busy}
          onChange={(e) => setPassword(e.target.value)}
        />
        {!online && <p role="status">É necessária uma ligação à Internet.</p>}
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
            disabled={!online || !parsed.success || unchanged}
          >
            Guardar alteração
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
