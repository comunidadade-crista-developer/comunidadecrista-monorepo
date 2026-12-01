import { AlertTriangle, Loader2, Moon, RefreshCw, Sun, WifiOff } from 'lucide-react';
import { useSyncStatus } from '@/lib/hooks/useSyncStatus';
import { useTheme } from '@/lib/hooks/useTheme';
import { Tooltip } from '../Tooltip';
import { cn } from '@/lib/utils/cn';

export function StatusIndicator() {
  const { status } = useSyncStatus();
  const { theme, toggle } = useTheme();

  if (status === 'online') {
    return (
      <Tooltip content={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}>
        <button
          onClick={toggle}
          aria-label={theme === 'dark' ? 'Activar modo claro' : 'Activar modo escuro'}
          className="inline-flex items-center justify-center w-9 h-9 rounded-[var(--radius-md)] hover:bg-[color:var(--color-surface-2)]"
        >
          {theme === 'dark' ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
        </button>
      </Tooltip>
    );
  }

  const meta = {
    loading: { icon: Loader2, label: 'A carregar', tone: 'muted', spin: true },
    syncing: { icon: RefreshCw, label: 'A sincronizar', tone: 'info', spin: true },
    offline: { icon: WifiOff, label: 'Offline', tone: 'warning', spin: false },
    sync_error: { icon: AlertTriangle, label: 'Falha', tone: 'danger', spin: false },
  } as const;

  const { icon: Icon, label, tone, spin } = meta[status];
  const toneClass = {
    muted: 'text-[color:var(--color-text-muted)]',
    info: 'text-[color:var(--color-info)]',
    warning: 'text-[color:var(--color-warning)]',
    danger: 'text-[color:var(--color-danger)]',
  }[tone];

  return (
    <div
      className={cn('inline-flex items-center gap-1.5 px-2 h-9 text-[length:var(--fs-xs)]', toneClass)}
      role="status"
      aria-live="polite"
    >
      <Icon size={16} className={spin ? 'animate-spin' : undefined} aria-hidden />
      <span className="hidden sm:inline">{label}</span>
    </div>
  );
}