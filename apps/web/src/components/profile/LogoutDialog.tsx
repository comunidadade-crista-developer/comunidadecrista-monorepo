import { Button } from "@/components/Button";
import { Dialog } from "@/components/Dialog";

interface LogoutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  pending: number;
  busy: boolean;
  error: boolean;
}

export function LogoutDialog({
  open,
  onOpenChange,
  onConfirm,
  pending,
  busy,
  error,
}: LogoutDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!busy) onOpenChange(value);
      }}
      title="Terminar sessão?"
      description="Poderás voltar a iniciar sessão com as tuas credenciais."
      footer={
        <>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button variant="danger" loading={busy} onClick={onConfirm}>
            Terminar sessão
          </Button>
        </>
      }
    >
      <div className="space-y-2 text-[length:var(--fs-sm)]">
        {pending > 0 && <p role="status">Tens operações por sincronizar.</p>}
        <p>
          As operações locais e o progresso de estudo permanecem guardados neste
          dispositivo, associados à tua conta.
        </p>
        <p>Sem ligação à internet, apenas a sessão local será terminada.</p>
        {error && (
          <p role="alert" className="text-[color:var(--color-danger)]">
            Não foi possível terminar a sessão. Tenta novamente.
          </p>
        )}
      </div>
    </Dialog>
  );
}
