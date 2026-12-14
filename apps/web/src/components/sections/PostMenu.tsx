import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { MoreHorizontal, Trash2 } from 'lucide-react';

export interface PostMenuProps {
  isMine: boolean;
  onDelete?: () => void;
}

export function PostMenu({ isMine, onDelete }: PostMenuProps) {
  if (!isMine) return null;

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          aria-label="Menu da partilha"
          className="p-2 rounded-[var(--radius-md)] hover:bg-[color:var(--color-surface-2)] text-[color:var(--color-text-muted)]"
        >
          <MoreHorizontal size={16} aria-hidden />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="min-w-[10rem] rounded-[var(--radius-md)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] shadow-[var(--shadow-md)] p-1 animate-fade-in z-50"
        >
          <DropdownMenu.Item
            onSelect={onDelete}
            className="flex items-center gap-2 px-3 py-2 rounded-[var(--radius-sm)] text-[length:var(--fs-sm)] text-[color:var(--color-danger)] cursor-pointer outline-none focus:bg-[color:var(--color-surface-2)]"
          >
            <Trash2 size={14} aria-hidden />
            Apagar
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}