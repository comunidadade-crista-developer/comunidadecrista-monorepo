import { Link, Outlet } from "@tanstack/react-router";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export default function AdminLayout() {
  return (
    <div className="min-h-screen bg-[color:var(--color-bg)]">
      <header className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)]">
        <div className="max-w-5xl mx-auto p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck aria-hidden />
            <strong>Comunidade Cristã · Administração</strong>
          </div>
          <Link
            to="/profile"
            className="inline-flex items-center gap-2 min-h-11 underline"
          >
            <ArrowLeft aria-hidden size={18} />
            Voltar à comunidade
          </Link>
        </div>
        <nav
          aria-label="Navegação administrativa"
          className="max-w-5xl mx-auto px-4 flex flex-wrap gap-2"
        >
          <Link
            to="/admin/review"
            className="p-3 min-h-11 [&[data-status=active]]:font-bold [&[data-status=active]]:underline"
          >
            Fila de revisão
          </Link>
          <Link
            to="/admin/reports"
            className="p-3 min-h-11 [&[data-status=active]]:font-bold [&[data-status=active]]:underline"
          >
            Denúncias
          </Link>
          <Link
            to="/admin/audit"
            className="p-3 min-h-11 [&[data-status=active]]:font-bold [&[data-status=active]]:underline"
          >
            Auditoria
          </Link>
        </nav>
      </header>
      <main className="max-w-5xl mx-auto p-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
