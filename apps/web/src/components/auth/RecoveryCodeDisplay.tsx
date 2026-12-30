import { Check, Copy, Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";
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
  const [copyFailed, setCopyFailed] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  useEffect(() => () => clearTimeout(copiedTimer.current), []);

  // O código só existe em memória: recarregar ou fechar antes de o guardar perde-o.
  useEffect(() => {
    if (confirmed) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [confirmed]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopyFailed(false);
      setCopied(true);
      clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  }

  function handleDownload() {
    const blob = new Blob(
      [`Comunidade Cristã — código de recuperação\n\n${code}\n\n${warning}\n`],
      { type: "text/plain;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "comunidade-crista-codigo-de-recuperacao.txt";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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

      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" variant="secondary" onClick={handleCopy}>
          {copied ? (
            <Check size={16} aria-hidden />
          ) : (
            <Copy size={16} aria-hidden />
          )}
          {copied ? "Copiado" : "Copiar código"}
        </Button>
        <Button type="button" variant="secondary" onClick={handleDownload}>
          <Download size={16} aria-hidden /> Descarregar código
        </Button>
      </div>
      {copyFailed && (
        <p
          role="status"
          className="text-center text-[length:var(--fs-sm)] text-[color:var(--color-danger)]"
        >
          Não foi possível copiar. Selecciona o código e copia-o manualmente.
        </p>
      )}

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
