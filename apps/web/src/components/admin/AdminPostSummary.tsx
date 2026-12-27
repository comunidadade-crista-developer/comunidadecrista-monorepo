import type {
  AdminReportsByCategory,
  PostCategory,
  PostStatus,
} from "@comunidade/shared";
import { Badge } from "@/components/Badge";

export const categoryLabels: Record<PostCategory, string> = {
  entendimento: "Entendimento",
  ensinamento: "Ensinamento",
  letra_cancao: "Letra de canção",
};
export const statusLabels: Record<PostStatus, string> = {
  pending_review: "Em revisão",
  published: "Publicado",
  rejected: "Rejeitado",
  hidden: "Oculto",
};
export const reportLabels = {
  spam: "Spam ou publicidade",
  off_topic: "Fora do tema",
  offensive: "Ofensa ou desrespeito",
  doctrine: "Ensino contrário à Palavra",
  other: "Outro motivo",
};
const flagLabels: Record<string, string> = {
  caps: "Demasiadas maiúsculas",
  repetition: "Repetição excessiva",
  punctuation: "Pontuação excessiva",
  keywords: "Palavras associadas a spam",
  contact_solicitation: "Pedido de contacto privado",
  mixed_script: "Mistura de alfabetos",
  reports_basic: "Limiar de denúncias de gravidade básica",
  reports_medium: "Limiar de denúncias de gravidade média",
  reports_high: "Limiar de denúncias de gravidade alta",
};
export const dateLabel = (iso: string) => new Date(iso).toLocaleString("pt-PT");

export function AdminStatus({ status }: { status: PostStatus }) {
  return (
    <Badge
      tone={
        status === "pending_review"
          ? "warning"
          : status === "published"
            ? "success"
            : status === "rejected"
              ? "danger"
              : "neutral"
      }
    >
      {statusLabels[status]}
    </Badge>
  );
}

export function ReviewSignals({ flags }: { flags: string[] }) {
  return (
    <div className="flex flex-col gap-1">
      <strong className="text-sm">Sinais de revisão</strong>
      {flags.length ? (
        <ul className="list-disc pl-5 text-sm break-words">
          {flags.map((flag, index) => (
            <li key={`${flag}-${index}`}>{flagLabels[flag] ?? flag}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm">Sem sinais registados.</p>
      )}
    </div>
  );
}

export function ReportCounts({
  counts,
  total,
}: {
  counts: AdminReportsByCategory;
  total: number;
}) {
  const categories = (
    Object.keys(reportLabels) as (keyof typeof reportLabels)[]
  ).filter((category) => counts[category] > 0);
  return (
    <div className="flex flex-col gap-1">
      <strong>
        {total} {total === 1 ? "denúncia aberta" : "denúncias abertas"}
      </strong>
      {categories.length > 0 && (
        <ul className="text-sm">
          {categories.map((category) => (
            <li key={category} className="flex justify-between gap-3">
              <span>{reportLabels[category]}</span>
              <span>{counts[category]}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
