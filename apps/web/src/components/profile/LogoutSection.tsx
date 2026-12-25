import { useState } from "react";
import { CloudUpload, LogOut } from "lucide-react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { useAuth } from "@/lib/hooks/useAuth";
import { useOwnedOutbox } from "@/lib/hooks/useOwnedOutbox";
import { LogoutDialog } from "./LogoutDialog";

export function LogoutSection() {
  const { logout } = useAuth();
  const { ops, isLoading } = useOwnedOutbox();
  const pending = ops.filter(
    (op) =>
      op.status === "pending" ||
      op.status === "syncing" ||
      op.status === "failed",
  ).length;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      await logout();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-semibold">Sessão</h2>
      {pending > 0 && (
        <div className="flex items-start gap-2 rounded-[var(--radius-md)] bg-[color:var(--color-surface-2)] p-3 text-[length:var(--fs-sm)]">
          <CloudUpload size={20} className="shrink-0" aria-hidden />{" "}
          <span>
            {pending}{" "}
            {pending === 1
              ? "operação por sincronizar"
              : "operações por sincronizar"}{" "}
            neste dispositivo.
          </span>
        </div>
      )}
      <Button
        variant="secondary"
        fullWidth
        disabled={isLoading}
        className="text-[color:var(--color-danger)]"
        onClick={() => {
          setError(false);
          setOpen(true);
        }}
      >
        <LogOut size={18} aria-hidden /> Terminar sessão
      </Button>
      <LogoutDialog
        open={open}
        onOpenChange={setOpen}
        onConfirm={() => void confirm()}
        pending={pending}
        busy={busy}
        error={error}
      />
    </Card>
  );
}
