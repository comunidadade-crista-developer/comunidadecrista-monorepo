import { Link } from "@tanstack/react-router";

export interface TermsAcceptanceProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  id?: string;
}

export function TermsAcceptance({
  checked,
  onChange,
  id = "accept-terms",
}: TermsAcceptanceProps) {
  return (
    <label
      htmlFor={id}
      className="flex items-start gap-2 cursor-pointer select-none"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-4 w-4 accent-[color:var(--color-primary)]"
      />
      <span className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
        Aceito os{" "}
        <Link
          to="/terms"
          className="underline text-[color:var(--color-primary)]"
        >
          Termos
        </Link>{" "}
        e a{" "}
        <Link
          to="/privacy"
          className="underline text-[color:var(--color-primary)]"
        >
          Política de Privacidade
        </Link>
        .
      </span>
    </label>
  );
}
