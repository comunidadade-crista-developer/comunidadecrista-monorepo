import { useState } from "react";
import { Link, Outlet } from "@tanstack/react-router";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Flag,
  History,
  Moon,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { Tooltip } from "@/components/Tooltip";
import { useTheme } from "@/lib/hooks/useTheme";
import "@/styles/admin.css";

const items = [
  { to: "/admin/review", label: "Fila de revisão", icon: ClipboardList },
  { to: "/admin/reports", label: "Denúncias", icon: Flag },
  { to: "/admin/audit", label: "Auditoria", icon: History },
] as const;

export default function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const { theme, toggle } = useTheme();
  return (
    <div className="admin-shell" data-collapsed={collapsed}>
      <header className="admin-header">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldCheck
            aria-hidden
            className="shrink-0 text-[color:var(--color-primary)]"
          />
          <strong>Comunidade Cristã · Administração</strong>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Tooltip content={theme === "dark" ? "Modo claro" : "Modo escuro"}>
            <button
              type="button"
              className="admin-icon-button"
              onClick={toggle}
              aria-label={
                theme === "dark" ? "Activar modo claro" : "Activar modo escuro"
              }
            >
              {theme === "dark" ? (
                <Sun aria-hidden size={20} />
              ) : (
                <Moon aria-hidden size={20} />
              )}
            </button>
          </Tooltip>
          <Link
            to="/profile"
            className="inline-flex items-center gap-2 min-h-11 underline"
          >
            <ArrowLeft aria-hidden size={18} />
            Voltar à comunidade
          </Link>
        </div>
      </header>
      <aside className="admin-sidebar">
        <nav id="admin-navigation" aria-label="Navegação administrativa">
          {items.map(({ to, label, icon: Icon }) => (
            <Tooltip key={to} content={label} side="right">
              <Link
                to={to}
                aria-label={label}
                className="admin-nav-link"
                activeProps={{ "aria-current": "page" }}
              >
                <Icon aria-hidden size={20} className="shrink-0" />
                <span className="admin-nav-label">{label}</span>
              </Link>
            </Tooltip>
          ))}
        </nav>
        <button
          type="button"
          className="admin-sidebar-toggle admin-icon-button"
          aria-controls="admin-navigation"
          aria-expanded={!collapsed}
          aria-label={
            collapsed
              ? "Expandir menu administrativo"
              : "Recolher menu administrativo"
          }
          onClick={() => setCollapsed((value) => !value)}
        >
          {collapsed ? (
            <ChevronRight aria-hidden size={20} />
          ) : (
            <ChevronLeft aria-hidden size={20} />
          )}
        </button>
      </aside>
      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
