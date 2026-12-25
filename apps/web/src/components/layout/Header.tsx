import { Link } from "@tanstack/react-router";
import { CircleHelp } from "lucide-react";
import { Tooltip } from "../Tooltip";
import { StatusIndicator } from "./StatusIndicator";

// Nota: ✝ é um cross glyph — não um emoji. É o símbolo mais directo. Se quiseres, substitui por um SVG inline ou um ícone Lucide (Cross não existe no Lucide actual; a alternativa é Church ou uma letra "C" estilizada).
export function Header() {
  return (
    <header
      className="sticky top-0 z-30 flex items-center gap-3 h-[var(--header-h)] px-4 border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)]/95 backdrop-blur"
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <Link to="/home" className="flex items-center gap-2 min-w-0">
        <span
          className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[color:var(--color-primary)]"
          aria-hidden
        >
          <img src="/favicon.png" alt="Logo" className="w-full h-full" />
        </span>
        <span className="truncate font-medium text-[length:var(--fs-base)]">
          Comunidade Cristã
        </span>
      </Link>

      <div className="ml-auto flex items-center gap-1">
        <Tooltip content="Suporte">
          <Link
            to="/support"
            aria-label="Suporte"
            className="inline-flex items-center justify-center w-9 h-9 rounded-[var(--radius-md)] hover:bg-[color:var(--color-surface-2)]"
          >
            <CircleHelp size={18} aria-hidden />
          </Link>
        </Tooltip>
        <StatusIndicator />
      </div>
    </header>
  );
}
