import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, id, className, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={inputId} className="text-[length:var(--fs-sm)] font-medium">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'h-11 px-3 rounded-[var(--radius-md)] bg-[color:var(--color-surface)] border text-[color:var(--color-text)]',
          'placeholder:text-[color:var(--color-text-muted)]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-primary)] focus-visible:ring-offset-2',
          error
            ? 'border-[color:var(--color-danger)]'
            : 'border-[color:var(--color-border)]',
          className,
        )}
        {...rest}
      />
      {error && (
        <p id={`${inputId}-error`} className="text-[length:var(--fs-sm)] text-[color:var(--color-danger)]">
          {error}
        </p>
      )}
      {!error && hint && (
        <p id={`${inputId}-hint`} className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
          {hint}
        </p>
      )}
    </div>
  );
});