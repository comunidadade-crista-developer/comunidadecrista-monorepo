import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { AdminAccess } from "@/components/admin/AdminAccess";

const AdminLayout = lazy(() => import("@/components/admin/AdminLayout"));

export const Route = createFileRoute("/admin")({
  component: () => (
    <AdminAccess>
      <Suspense fallback={<p role="status">A carregar administração…</p>}>
        <AdminLayout />
      </Suspense>
    </AdminAccess>
  ),
});
