import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
const AdminAuditPage = lazy(() => import("@/components/admin/AdminAuditPage"));
export const Route = createFileRoute("/admin/audit")({
  component: () => (
    <Suspense fallback={<h1 className="font-serif text-2xl">Auditoria</h1>}>
      <AdminAuditPage />
    </Suspense>
  ),
});
