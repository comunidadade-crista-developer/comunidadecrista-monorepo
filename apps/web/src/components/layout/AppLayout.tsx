import type { ReactNode } from "react";
import { useSidebar } from "@/lib/hooks/useSidebar";
import { ComposerSheet } from "@/components/compose/ComposerSheet";
import { Header } from "./Header";
import { Navbar } from "./Navbar";
import { Sidebar } from "./Sidebar";
import { cn } from "@/lib/utils/cn";

export function AppLayout({ children }: { children: ReactNode }) {
  const { collapsed } = useSidebar();

  return (
    <div className="min-h-screen bg-[color:var(--color-bg)]">
      <Sidebar />
      <div
        className={cn(
          "lg:pl-[var(--sidebar-w-collapsed)] transition-[padding-left] duration-200",
          !collapsed && "lg:pl-[var(--sidebar-w-expanded)]",
        )}
      >
        <Header />
        <main className="pb-[calc(var(--navbar-h)+env(safe-area-inset-bottom))] lg:pb-0">
          {children}
        </main>
      </div>
      <Navbar />
      <ComposerSheet />
    </div>
  );
}
