import { Button } from "../Button";
import { Dialog } from "../Dialog";

interface DeletePostDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export function DeletePostDialog({
  open,
  onOpenChange,
  onConfirm,
}: DeletePostDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Apagar partilha?"
      description="Esta acção irá remover a tua partilha da comunidade e não poderá ser desfeita após o envio."
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            Apagar
          </Button>
        </>
      }
    >
      <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
        Se estiveres offline, o pedido ficará guardado neste dispositivo até ser
        sincronizado.
      </p>
    </Dialog>
  );
}
