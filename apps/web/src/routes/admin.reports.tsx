import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
const AdminReportsPage = lazy(
  () => import("@/components/admin/AdminReportsPage"),
);
export const Route = createFileRoute("/admin/reports")({
  component: () => (
    <Suspense fallback={<h1 className="font-serif text-2xl">Denúncias</h1>}>
      <AdminReportsPage />
    </Suspense>
  ),
});
