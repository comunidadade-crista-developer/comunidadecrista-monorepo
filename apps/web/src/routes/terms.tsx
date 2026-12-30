import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, LegalSection } from "@/components/layout/LegalLayout";
import { TERMS_SECTIONS } from "@/lib/content/legal";
import { LEGAL_LAST_UPDATED, formatLegalDate } from "@/lib/constants";

export const Route = createFileRoute("/terms")({
  component: TermsPage,
});

function TermsPage() {
  return (
    <LegalLayout
      title="Termos e Condições"
      subtitle="Ao usar a Comunidade Cristã, aceitas estes termos."
      lastUpdated={formatLegalDate(LEGAL_LAST_UPDATED)}
    >
      {TERMS_SECTIONS.map((s) => (
        <LegalSection key={s.number} number={s.number} title={s.title}>
          {s.body.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </LegalSection>
      ))}
    </LegalLayout>
  );
}
