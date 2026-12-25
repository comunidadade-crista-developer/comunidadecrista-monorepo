export const APP_NAME = "Comunidade Cristã" as const;
export const APP_AUTHOR = "Gekko Dreamers" as const;
export const CONTACT_EMAIL =
  "contacto.comunidadecrista@protonmail.com" as const;
export const GITHUB_URL =
  "https://github.com/comunidadade-crista-developer/comunidadecrista-monorepo" as const;

export const LEGAL_VERSION = "1.0" as const;
export const LEGAL_LAST_UPDATED = "2026-12-01" as const;

export function formatLegalDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).toLocaleDateString("pt-PT", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
