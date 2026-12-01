import { Check, PenLine } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

export interface StudyCheckboxesProps {
  read: boolean;
  understood: boolean;
  onReadChange: (v: boolean) => void;
  onUnderstoodChange: (v: boolean) => void;
}

export function StudyCheckboxes({
  read,
  understood,
  onReadChange,
  onUnderstoodChange,
}: StudyCheckboxesProps) {
  return (
    <div className="flex flex-col gap-2">
      <Checkbox
        checked={read}
        onChange={onReadChange}
        icon={<Check size={14} aria-hidden />}
        label="Lido"
      />
      <Checkbox
        checked={understood}
        onChange={onUnderstoodChange}
        icon={<PenLine size={14} aria-hidden />}
        label="Deixou entendimento"
      />
    </div>
  );
}

function Checkbox({
  checked,
  onChange,
  icon,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
      <span
        role="checkbox"
        aria-checked={checked}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            onChange(!checked);
          }
        }}
        onClick={() => onChange(!checked)}
        className={cn(
          'inline-flex items-center justify-center w-6 h-6 rounded-[var(--radius-sm)] border transition-colors',
          checked
            ? 'bg-[color:var(--color-primary)] border-[color:var(--color-primary)] text-[color:var(--color-primary-fg)]'
            : 'border-[color:var(--color-border)] bg-[color:var(--color-surface)]',
        )}
      >
        {checked && icon}
      </span>
      <span className="text-[length:var(--fs-sm)]">{label}</span>
    </label>
  );
}