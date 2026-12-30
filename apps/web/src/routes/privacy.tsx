import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, LegalSection } from "@/components/layout/LegalLayout";
import { PRIVACY_SECTIONS } from "@/lib/content/privacy";
import { LEGAL_LAST_UPDATED, formatLegalDate } from "@/lib/constants";

export const Route = createFileRoute("/privacy")({
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <LegalLayout
      title="Política de Privacidade"
      subtitle="Recolhemos o mínimo. Não vendemos. Não rastreamos."
      lastUpdated={formatLegalDate(LEGAL_LAST_UPDATED)}
    >
      {PRIVACY_SECTIONS.map((s) => (
        <LegalSection key={s.number} number={s.number} title={s.title}>
          {s.body.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </LegalSection>
      ))}
    </LegalLayout>
  );
}
