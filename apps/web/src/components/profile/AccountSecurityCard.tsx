import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { useOnline } from "@/lib/hooks/useOnline";
import { ChangePasswordDialog } from "./ChangePasswordDialog";
import { DeleteAccountDialog } from "./DeleteAccountDialog";

export function AccountSecurityCard({
  ownerId,
  username,
}: {
  ownerId: string;
  username: string;
}) {
  const [open, setOpen] = useState(false);
  const [deletionOpen, setDeletionOpen] = useState(false);
  const online = useOnline();
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-semibold flex items-center gap-2">
        <LockKeyhole size={20} aria-hidden /> Segurança da conta
      </h2>
      <p className="text-sm text-[color:var(--color-text-muted)]">
        Mantém a tua palavra-passe segura e não a partilhes com outras pessoas.
      </p>
      <Button
        variant="secondary"
        fullWidth
        disabled={!online}
        onClick={() => setOpen(true)}
      >
        Alterar palavra-passe
      </Button>
      {!online && (
        <p className="text-sm text-[color:var(--color-text-muted)]">
          Alterar a palavra-passe requer ligação à internet.
        </p>
      )}
      <div className="flex flex-col gap-2 border-t border-[color:var(--color-border)] pt-3">
        <h3 className="font-medium">Apagamento da conta</h3>
        <p className="text-sm text-[color:var(--color-text-muted)]">
          Podes solicitar o apagamento da tua conta e escolher o destino das
          tuas partilhas.
        </p>
        <Button
          variant="secondary"
          className="text-[color:var(--color-danger)]"
          fullWidth
          disabled={!online}
          onClick={() => setDeletionOpen(true)}
        >
          Apagar conta
        </Button>
        {!online && (
          <p className="text-sm">O apagamento requer ligação à Internet.</p>
        )}
      </div>
      {deletionOpen && (
        <DeleteAccountDialog
          ownerId={ownerId}
          onClose={() => setDeletionOpen(false)}
        />
      )}
      {open && (
        <ChangePasswordDialog
          ownerId={ownerId}
          username={username}
          onClose={() => setOpen(false)}
        />
      )}
    </Card>
  );
}
