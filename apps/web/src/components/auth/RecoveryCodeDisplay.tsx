import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "../Button";

export interface RecoveryCodeDisplayProps {
  code: string;
  warning: string;
  onContinue: () => void;
}

export function RecoveryCodeDisplay({
  code,
  warning,
  onContinue,
}: RecoveryCodeDisplayProps) {
  const [copied, setCopied] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* fallback silencioso — o utilizador pode seleccionar manualmente */
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-[var(--radius-md)] border-2 border-[color:var(--color-primary)] bg-[color:var(--color-surface-2)] px-4 py-5 text-center">
        <code
          className="font-mono text-[length:var(--fs-xl)] tracking-widest select-all break-all"
          aria-label="Código de recuperação"
        >
          {code}
        </code>
      </div>

      <Button
        type="button"
        variant="secondary"
        onClick={handleCopy}
        className="self-center"
      >
        {copied ? (
          <Check size={16} aria-hidden />
        ) : (
          <Copy size={16} aria-hidden />
        )}
        {copied ? "Copiado" : "Copiar código"}
      </Button>

      <div className="rounded-[var(--radius-md)] border border-[color:var(--color-warning)] bg-[color:var(--color-surface-2)] px-3 py-2 text-[length:var(--fs-sm)] text-[color:var(--color-text)]">
        <p>{warning}</p>
      </div>

      <label className="flex items-start gap-2 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          className="mt-1 h-4 w-4 accent-[color:var(--color-primary)]"
        />
        <span className="text-[length:var(--fs-sm)]">
          Guardei o código num lugar seguro.
        </span>
      </label>

      <Button
        type="button"
        onClick={onContinue}
        disabled={!confirmed}
        fullWidth
      >
        Continuar
      </Button>
    </div>
  );
}
