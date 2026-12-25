import { AlertTriangle } from "lucide-react";
import { Button } from "./Button";

export interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = "Algo falhou",
  description = "Não foi possível carregar. Tenta novamente.",
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <AlertTriangle
        className="text-[color:var(--color-danger)]"
        size={40}
        aria-hidden
      />
      <h3 className="text-[length:var(--fs-lg)] font-medium">{title}</h3>
      <p className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)] max-w-sm">
        {description}
      </p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Tentar novamente
        </Button>
      )}
    </div>
  );
}
