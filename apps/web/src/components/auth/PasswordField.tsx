import { Eye, EyeOff } from "lucide-react";
import { forwardRef, useState } from "react";
import { Input, type InputProps } from "../Input";

export const PasswordField = forwardRef<
  HTMLInputElement,
  Omit<InputProps, "type" | "rightElement">
>(function PasswordField(props, ref) {
  const [visible, setVisible] = useState(false);
  return (
    <Input
      ref={ref}
      {...props}
      type={visible ? "text" : "password"}
      rightElement={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={
            visible ? "Ocultar palavra-passe" : "Mostrar palavra-passe"
          }
          className="p-2 rounded-[var(--radius-sm)] hover:bg-[color:var(--color-surface-2)] text-[color:var(--color-text-muted)]"
        >
          {visible ? (
            <EyeOff size={16} aria-hidden />
          ) : (
            <Eye size={16} aria-hidden />
          )}
        </button>
      }
    />
  );
});
