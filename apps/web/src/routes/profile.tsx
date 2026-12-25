import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppLayout } from "@/components/layout/AppLayout";
import { RequireAuth } from "@/lib/auth/RequireAuth";

export const Route = createFileRoute("/profile")({
  component: () => (
    <RequireAuth>
      <AppLayout>
        <Outlet />
      </AppLayout>
    </RequireAuth>
  ),
});
