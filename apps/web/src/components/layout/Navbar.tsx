import { Link } from "@tanstack/react-router";
import { BookOpen, Compass, Heart, Home, User } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const items = [
  { to: "/home", label: "Início", icon: Home },
  { to: "/gospel", label: "Ensinamentos", icon: BookOpen },
  { to: "/explore", label: "Explorar", icon: Compass },
  { to: "/profile", label: "Perfil", icon: User },
  { to: "/contribute", label: "Contribuir", icon: Heart },
] as const;

export function Navbar() {
  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-30 flex items-stretch h-[var(--navbar-h)] border-t border-[color:var(--color-border)] bg-[color:var(--color-surface)]/95 backdrop-blur lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="Navegação principal"
    >
      {items.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          className="flex-1 flex flex-col items-center justify-center gap-0.5 text-[length:var(--fs-xs)] text-[color:var(--color-text-muted)]"
          activeProps={{
            className: cn("text-[color:var(--color-primary)] font-medium"),
          }}
        >
          <Icon size={20} aria-hidden />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
