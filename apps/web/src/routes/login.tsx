import { createFileRoute, Link } from '@tanstack/react-router';
import { AuthLayout } from '@/components/layout/AuthLayout';

export const Route = createFileRoute('/login')({
  component: () => (
    <AuthLayout>
      <p className="text-center text-[length:var(--fs-sm)] text-[color:var(--color-text-muted)]">
        Formulário de login chega em E8.
      </p>
      <Link
        to="/home"
        className="inline-flex items-center justify-center h-11 px-5 rounded-[var(--radius-md)] bg-[color:var(--color-primary)] text-[color:var(--color-primary-fg)] font-medium"
      >
        Entrar (mock)
      </Link>
    </AuthLayout>
  ),
});