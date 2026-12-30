import { Link } from "@tanstack/react-router";

export interface TermsAcceptanceProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  id?: string;
  disabled?: boolean;
  error?: string;
}

export function TermsAcceptance({
  checked,
  onChange,
  id = "accept-terms",
  disabled,
  error,
}: TermsAcceptanceProps) {
  return (
    <div className="flex flex-col gap-2 text-[length:var(--fs-sm)]">
      <p className="text-[color:var(--color-text-muted)]">
        Lê os{" "}
        <Link
          to="/terms"
          target="_blank"
          rel="noopener noreferrer"
          className="underline text-[color:var(--color-primary)]"
        >
          Termos
        </Link>{" "}
        e a{" "}
        <Link
          to="/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="underline text-[color:var(--color-primary)]"
        >
          Política de Privacidade
        </Link>{" "}
        (abrem num novo separador para manteres os dados deste formulário).
      </p>
      <label
        htmlFor={id}
        className="flex min-h-11 items-center gap-3 cursor-pointer select-none"
      >
        <input
          id={id}
          type="checkbox"
          checked={checked}
          required
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => onChange(e.target.checked)}
          className="h-5 w-5 shrink-0 accent-[color:var(--color-primary)]"
        />
        <span>Aceito os Termos e a Política de Privacidade.</span>
      </label>
      <p
        id={`${id}-error`}
        aria-live="polite"
        className={error ? "text-[color:var(--color-danger)]" : "sr-only"}
      >
        {error ?? ""}
      </p>
    </div>
  );
}
