import {
  ReportRequest,
  REPORT_REASON_MAX,
  type ReportCategory,
  type ReportRequest as ReportData,
} from "@comunidade/shared";
import { useState } from "react";
import { Button } from "../Button";
import { Dialog } from "../Dialog";

const categories: ReadonlyArray<{ value: ReportCategory; label: string }> = [
  { value: "spam", label: "Spam ou publicidade" },
  { value: "off_topic", label: "Fora do tema" },
  { value: "offensive", label: "Ofensa ou desrespeito" },
  { value: "doctrine", label: "Ensino contrário à Palavra" },
  { value: "other", label: "Outro motivo" },
];

interface Props {
  onOpenChange: (open: boolean) => void;
  onConfirm: (data?: ReportData) => Promise<boolean>;
  withdraw: boolean;
}

export function ReportPostDialog({ onOpenChange, onConfirm, withdraw }: Props) {
  const [category, setCategory] = useState<ReportCategory | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const parsed = ReportRequest.safeParse({
    category,
    ...(reason.trim() ? { reason } : {}),
  });
  async function submit() {
    if (busy || (!withdraw && !parsed.success)) return;
    setBusy(true);
    try {
      const saved = withdraw
        ? await onConfirm()
        : parsed.success && (await onConfirm(parsed.data));
      if (saved) onOpenChange(false);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!busy) onOpenChange(open);
      }}
      title={
        withdraw
          ? "Cancelar denúncia?"
          : "Por que motivo denuncias esta partilha?"
      }
      description={
        withdraw
          ? "Ao retirar a denúncia, não poderás denunciar novamente esta partilha."
          : "Selecciona o motivo. A denúncia será avaliada pela moderação."
      }
      footer={
        <>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            loading={busy}
            disabled={!withdraw && !parsed.success}
            onClick={() => void submit()}
          >
            {withdraw ? "Retirar denúncia" : "Denunciar"}
          </Button>
        </>
      }
    >
      {!withdraw && (
        <fieldset disabled={busy} className="flex flex-col gap-2">
          <legend className="sr-only">Motivo da denúncia</legend>
          {categories.map((item) => (
            <label
              key={item.value}
              className="flex min-h-11 items-center gap-3 rounded-[var(--radius-md)] border border-[color:var(--color-border)] px-3 py-2 cursor-pointer"
            >
              <input
                type="radio"
                name="report-category"
                checked={category === item.value}
                onChange={() => {
                  setCategory(item.value);
                  setReason("");
                }}
              />
              <span className="text-[length:var(--fs-sm)]">{item.label}</span>
            </label>
          ))}
          {category === "other" && (
            <label className="flex flex-col gap-2 text-[length:var(--fs-sm)]">
              Motivo (3–500 caracteres)
              <textarea
                required
                minLength={3}
                maxLength={REPORT_REASON_MAX}
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-[var(--radius-md)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3"
              />
            </label>
          )}
        </fieldset>
      )}
      <p className="mt-3 text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
        Sem ligação, o pedido fica guardado neste dispositivo até ser
        sincronizado.
      </p>
    </Dialog>
  );
}
