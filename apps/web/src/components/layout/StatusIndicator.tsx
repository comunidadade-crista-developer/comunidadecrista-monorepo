import {
  AlertTriangle,
  Loader2,
  Moon,
  RefreshCw,
  Sun,
  WifiOff,
} from "lucide-react";
import { useSyncStatus } from "@/lib/hooks/useSyncStatus";
import { useTheme } from "@/lib/hooks/useTheme";
import { Tooltip } from "../Tooltip";
import { cn } from "@/lib/utils/cn";

function operationCount(
  count: number,
  singular: string,
  plural: string,
): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function StatusIndicator() {
  const { status, pendingCount, failedCount } = useSyncStatus();
  const { theme, toggle } = useTheme();

  if (status === "online" && pendingCount === 0) {
    return (
      <Tooltip content={theme === "dark" ? "Modo claro" : "Modo escuro"}>
        <button
          onClick={toggle}
          aria-label={
            theme === "dark" ? "Activar modo claro" : "Activar modo escuro"
          }
          className="inline-flex items-center justify-center w-9 h-9 rounded-[var(--radius-md)] hover:bg-[color:var(--color-surface-2)]"
        >
          {theme === "dark" ? (
            <Sun size={18} aria-hidden />
          ) : (
            <Moon size={18} aria-hidden />
          )}
        </button>
      </Tooltip>
    );
  }

  const isSyncing = status === "syncing";
  const isOffline = status === "offline";
  const hasFailed = status === "sync_error" || failedCount > 0;

  let icon = <Loader2 size={16} className="animate-spin" aria-hidden />;
  let label = "A sincronizar";
  let toneClass = "text-[color:var(--color-info)]";

  if (isOffline) {
    icon = <WifiOff size={16} aria-hidden />;
    const pendingLabel = operationCount(
      pendingCount,
      "operação por enviar",
      "operações por enviar",
    );
    label =
      pendingCount > 0
        ? `Sem ligação · ${pendingLabel}`
        : "Sem ligação à Internet";
    toneClass = "text-[color:var(--color-warning)]";
  } else if (hasFailed) {
    icon = <AlertTriangle size={16} aria-hidden />;
    label =
      failedCount > 0
        ? operationCount(
            failedCount,
            "operação com falha",
            "operações com falha",
          )
        : "Erro na sincronização";
    toneClass = "text-[color:var(--color-danger)]";
  } else if (isSyncing) {
    label =
      pendingCount > 0
        ? `A sincronizar ${operationCount(
            pendingCount,
            "operação",
            "operações",
          )}`
        : "A sincronizar";
  } else if (pendingCount > 0) {
    icon = <RefreshCw size={16} aria-hidden />;
    label = operationCount(
      pendingCount,
      "operação por enviar",
      "operações por enviar",
    );
    toneClass = "text-[color:var(--color-text-muted)]";
  }

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 px-2 h-9 text-[length:var(--fs-xs)]",
        toneClass,
      )}
      title={label}
      role="status"
      aria-live="polite"
    >
      {icon}
      <span className="sr-only sm:not-sr-only">{label}</span>
    </div>
  );
}
