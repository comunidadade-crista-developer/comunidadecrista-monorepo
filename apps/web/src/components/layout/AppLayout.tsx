import type { ReactNode } from "react";
import { useSidebar } from "@/lib/hooks/useSidebar";
import { ComposerSheet } from "@/components/compose/ComposerSheet";
import { Header } from "./Header";
import { Navbar } from "./Navbar";
import { Sidebar } from "./Sidebar";
import { cn } from "@/lib/utils/cn";

export function AppLayout({ children }: { children: ReactNode }) {
  const { collapsed, toggle } = useSidebar();

  return (
    <div className="min-h-screen bg-[color:var(--color-bg)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-[color:var(--color-surface)] focus:p-3"
      >
        Saltar para o conteúdo
      </a>
      <Header />
      <Sidebar collapsed={collapsed} toggle={toggle} />
      <div
        className={cn(
          "lg:pl-[var(--sidebar-w-collapsed)] transition-[padding-left] duration-200",
          !collapsed && "lg:pl-[var(--sidebar-w-expanded)]",
        )}
      >
        <main
          id="main-content"
          tabIndex={-1}
          className="scroll-mt-[var(--header-h)] pb-[calc(var(--navbar-h)+env(safe-area-inset-bottom))] lg:pb-0"
        >
          {children}
        </main>
      </div>
      <Navbar />
      <ComposerSheet />
    </div>
  );
}
