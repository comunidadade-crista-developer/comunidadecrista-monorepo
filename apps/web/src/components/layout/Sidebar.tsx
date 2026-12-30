import { Link } from "@tanstack/react-router";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Heart,
  Home,
  User,
} from "lucide-react";
import { Tooltip } from "../Tooltip";
import { cn } from "@/lib/utils/cn";

const items = [
  { to: "/home", label: "Início", icon: Home },
  { to: "/gospel", label: "Ensinamentos", icon: BookOpen },
  { to: "/explore", label: "Explorar", icon: Compass },
  { to: "/profile", label: "Perfil", icon: User },
  { to: "/contribute", label: "Contribuir", icon: Heart },
] as const;

export function Sidebar({
  collapsed,
  toggle,
}: {
  collapsed: boolean;
  toggle: () => void;
}) {
  return (
    <aside
      className={cn(
        "hidden lg:flex flex-col fixed left-0 top-[var(--header-h)] bottom-0 z-30 border-r border-[color:var(--color-border)] bg-[color:var(--color-surface)] transition-[width] duration-200",
        collapsed
          ? "w-[var(--sidebar-w-collapsed)]"
          : "w-[var(--sidebar-w-expanded)]",
      )}
    >
      <nav
        id="desktop-navigation"
        className="flex-1 flex flex-col py-4 gap-2 px-2 overflow-y-auto"
        aria-label="Navegação principal"
      >
        {items.map(({ to, label, icon: Icon }) => {
          const link = (
            <Link
              key={to}
              to={to}
              className={cn(
                "flex items-center gap-3 px-3 h-11 shrink-0 rounded-[var(--radius-md)] text-[color:var(--color-text-muted)] hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-text)]",
                collapsed && "justify-center px-0",
              )}
              activeProps={{
                className:
                  "bg-[color:var(--color-surface-2)] text-[color:var(--color-primary)] font-medium",
              }}
              aria-label={label}
            >
              <Icon size={20} aria-hidden />
              {!collapsed && <span>{label}</span>}
            </Link>
          );
          return collapsed ? (
            <Tooltip key={to} content={label} side="right">
              {link}
            </Tooltip>
          ) : (
            link
          );
        })}
      </nav>

      <div className="p-2 border-t border-[color:var(--color-border)]">
        <button
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-controls="desktop-navigation"
          aria-label={
            collapsed ? "Expandir menu lateral" : "Colapsar menu lateral"
          }
          className="w-full h-11 flex items-center justify-center rounded-[var(--radius-md)] hover:bg-[color:var(--color-surface-2)]"
        >
          {collapsed ? (
            <ChevronRight size={18} aria-hidden />
          ) : (
            <ChevronLeft size={18} aria-hidden />
          )}
        </button>
      </div>
    </aside>
  );
}
