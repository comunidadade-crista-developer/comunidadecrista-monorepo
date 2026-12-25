import { forwardRef, useId, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea(
    { label, hint, error, id, className, rows = 5, ...rest },
    ref,
  ) {
    const autoId = useId();
    const taId = id ?? autoId;
    const describedBy = error
      ? `${taId}-error`
      : hint
        ? `${taId}-hint`
        : undefined;

    return (
      <div className="flex flex-col gap-1">
        {label && (
          <label
            htmlFor={taId}
            className="text-[length:var(--fs-sm)] font-medium"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={taId}
          rows={rows}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "px-3 py-2 rounded-[var(--radius-md)] bg-[color:var(--color-surface)] border text-[color:var(--color-text)] resize-y min-h-[100px]",
            "placeholder:text-[color:var(--color-text-muted)]",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-primary)] focus-visible:ring-offset-2",
            error
              ? "border-[color:var(--color-danger)]"
              : "border-[color:var(--color-border)]",
            className,
          )}
          {...rest}
        />
        {error && (
          <p
            id={`${taId}-error`}
            className="text-[length:var(--fs-sm)] text-[color:var(--color-danger)]"
          >
            {error}
          </p>
        )}
        {!error && hint && (
          <p
            id={`${taId}-hint`}
            className="text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]"
          >
            {hint}
          </p>
        )}
      </div>
    );
  },
);
