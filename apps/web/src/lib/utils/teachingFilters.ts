import type { GospelCardPublic } from "@comunidade/shared";
import type { ReadStateValues } from "@/lib/db/studyProgress";

export const GOSPEL_BOOKS = ["Mateus", "Marcos", "Lucas", "João"] as const;
export type GospelBook = "all" | (typeof GOSPEL_BOOKS)[number];
export type GospelProgress = "all" | "unread" | "read" | "understood";

export interface TeachingFilters {
  query: string;
  book: GospelBook;
  progress: GospelProgress;
}

export function filterTeachings(
  cards: readonly GospelCardPublic[],
  filters: TeachingFilters,
  states: ReadonlyMap<string, ReadStateValues>,
): GospelCardPublic[] {
  const query = filters.query.trim().toLowerCase();
  return cards.filter((card) => {
    if (
      query &&
      ![
        card.title,
        card.summary,
        card.gospelReference,
        ...card.ntReferences,
        ...card.otReferences,
      ].some((text) => text.toLowerCase().includes(query))
    ) {
      return false;
    }
    if (
      filters.book !== "all" &&
      ![card.gospelReference, ...card.ntReferences].some((reference) =>
        reference.split(";").some((part) => {
          const value = part.trim();
          return value === filters.book || value.startsWith(`${filters.book} `);
        }),
      )
    ) {
      return false;
    }
    const state = states.get(card.slug);
    if (filters.progress === "read") return !!state?.read;
    if (filters.progress === "unread") return !state?.read;
    if (filters.progress === "understood") return !!state?.understood;
    return true;
  });
}
