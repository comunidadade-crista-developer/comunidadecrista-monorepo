import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
const AdminReviewPage = lazy(
  () => import("@/components/admin/AdminReviewPage"),
);
export const Route = createFileRoute("/admin/review")({
  component: () => (
    <Suspense
      fallback={<h1 className="font-serif text-2xl">Fila de revisão</h1>}
    >
      <AdminReviewPage />
    </Suspense>
  ),
});
