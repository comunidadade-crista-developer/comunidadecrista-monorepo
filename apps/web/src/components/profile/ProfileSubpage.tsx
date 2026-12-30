import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import "@/styles/profile.css";

export function ProfileSubpage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="profile-history mx-auto max-w-2xl xl:max-w-4xl px-4 py-6 flex flex-col gap-4 lg:px-8">
      <Link
        to="/profile"
        className="inline-flex self-start items-center gap-2 min-h-11 text-[color:var(--color-primary)]"
      >
        <ArrowLeft size={20} aria-hidden /> Voltar ao Perfil
      </Link>
      <h1 className="font-serif text-[length:var(--fs-3xl)] text-[color:var(--color-primary)]">
        {title}
      </h1>
      {children}
    </div>
  );
}
