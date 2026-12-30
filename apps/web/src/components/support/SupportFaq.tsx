import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { SUPPORT_FAQ } from "@/lib/content/support";

export function SupportFaq({ accessOnly = false }: { accessOnly?: boolean }) {
  return (
    <section aria-labelledby="support-faq" className="flex flex-col gap-3">
      <h2 id="support-faq" className="font-semibold text-[length:var(--fs-xl)]">
        Perguntas frequentes
      </h2>
      {SUPPORT_FAQ.filter(({ id }) => !accessOnly || id === "recovery").map(
        ({ id, question, answer }) => (
          <details
            key={id}
            className="group rounded-[var(--radius-lg)] border border-[#817970] bg-[color:var(--color-surface)]"
          >
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-[var(--radius-lg)] p-4 font-medium focus-visible:ring-2 focus-visible:ring-[color:var(--color-primary)]">
              {question}
              <ChevronDown
                size={18}
                aria-hidden
                className="shrink-0 group-open:rotate-180"
              />
            </summary>
            <div className="flex flex-col gap-3 px-4 pb-4 text-[length:var(--fs-sm)] leading-relaxed">
              {answer.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {id === "reports" && (
                <Link
                  className="inline-flex min-h-11 items-center underline"
                  to="/profile/reports"
                >
                  As minhas denúncias
                </Link>
              )}
              {id === "links" && (
                <Link
                  className="inline-flex min-h-11 items-center underline"
                  to="/terms"
                >
                  Consultar as regras da comunidade
                </Link>
              )}
              {id === "recovery" && (
                <Link
                  className="inline-flex min-h-11 items-center underline"
                  to="/recover"
                >
                  Recuperar a minha conta
                </Link>
              )}
              {id === "privacy" && (
                <Link
                  className="inline-flex min-h-11 items-center underline"
                  to="/privacy"
                >
                  Consultar a Política de Privacidade
                </Link>
              )}
            </div>
          </details>
        ),
      )}
    </section>
  );
}
