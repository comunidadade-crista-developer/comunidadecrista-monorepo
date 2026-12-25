import { useQuery } from "@tanstack/react-query";
import { fetchCards } from "@/lib/api/cards";
import { cacheCards, readCachedCards } from "@/lib/db/cacheSync";

export const cardsQueryKey = ["cards"] as const;

export function useCards() {
  return useQuery({
    queryKey: cardsQueryKey,
    queryFn: async () => {
      try {
        const cards = await fetchCards();
        await cacheCards(cards);
        return cards;
      } catch (err) {
        const cached = await readCachedCards();
        if (cached.length > 0) return cached;
        throw err;
      }
    },
    staleTime: 5 * 60_000,
  });
}
