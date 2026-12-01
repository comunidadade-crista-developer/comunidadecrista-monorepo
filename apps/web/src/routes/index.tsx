import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/')({
  component: SplashStub,
});

function SplashStub() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[color:var(--color-bg)]">
      <h1 className="font-serif text-[color:var(--color-primary)] text-2xl">
        Comunidade Cristã
      </h1>
    </main>
  );
}