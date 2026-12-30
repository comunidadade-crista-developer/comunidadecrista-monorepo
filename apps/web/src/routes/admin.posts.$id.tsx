import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
const AdminPostPage = lazy(() => import("@/components/admin/AdminPostPage"));
export const Route = createFileRoute("/admin/posts/$id")({ component: Detail });
function Detail() {
  const { id } = Route.useParams();
  return (
    <Suspense fallback={<p role="status">A carregar detalhe…</p>}>
      <AdminPostPage id={id} />
    </Suspense>
  );
}
