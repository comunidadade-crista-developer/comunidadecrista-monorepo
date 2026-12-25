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
import { cn } from "@/lib/utils/cn";
import { useSidebar } from "@/lib/hooks/useSidebar";

const items = [
  { to: "/home", label: "Início", icon: Home },
  { to: "/gospel", label: "Ensinamentos", icon: BookOpen },
  { to: "/explore", label: "Explorar", icon: Compass },
  { to: "/profile", label: "Perfil", icon: User },
  { to: "/contribute", label: "Contribuir", icon: Heart },
] as const;

export function Sidebar() {
  const { collapsed, toggle } = useSidebar();

  return (
    <aside
      className={cn(
        "hidden lg:flex flex-col fixed left-0 top-0 bottom-0 z-30 border-r border-[color:var(--color-border)] bg-[color:var(--color-surface)] transition-[width] duration-200",
        collapsed
          ? "w-[var(--sidebar-w-collapsed)]"
          : "w-[var(--sidebar-w-expanded)]",
      )}
    >
      <div className="h-[var(--header-h)] flex items-center px-3 border-b border-[color:var(--color-border)]">
        <Link to="/home" className="flex items-center gap-2 min-w-0">
          <span
            className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[color:var(--color-primary)]"
            aria-hidden
          >
            <img src="/favicon.png" alt="Logo" className="w-full h-full" />
          </span>
          {!collapsed && (
            <span className="truncate font-medium">Comunidade Cristã</span>
          )}
        </Link>
      </div>

      <nav
        className="flex-1 flex flex-col py-3 gap-1 px-2"
        aria-label="Navegação principal"
      >
        {items.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className={cn(
              "flex items-center gap-3 px-3 h-11 rounded-[var(--radius-md)] text-[color:var(--color-text-muted)] hover:bg-[color:var(--color-surface-2)]",
              collapsed && "justify-center px-0",
            )}
            activeProps={{
              className:
                "bg-[color:var(--color-surface-2)] text-[color:var(--color-primary)] font-medium",
            }}
            title={collapsed ? label : undefined}
          >
            <Icon size={20} aria-hidden />
            {!collapsed && <span>{label}</span>}
          </Link>
        ))}
      </nav>

      <div className="p-2 border-t border-[color:var(--color-border)]">
        <button
          onClick={toggle}
          aria-label={
            collapsed ? "Expandir menu lateral" : "Colapsar menu lateral"
          }
          className="w-full h-10 flex items-center justify-center rounded-[var(--radius-md)] hover:bg-[color:var(--color-surface-2)]"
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
