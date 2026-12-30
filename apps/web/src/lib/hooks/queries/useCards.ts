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
        // Um erro de quota/armazenamento não invalida a resposta online.
        await cacheCards(cards).catch(() => undefined);
        return cards;
      } catch (err) {
        const cached = await readCachedCards();
        if (cached.length > 0) return cached;
        throw err;
      }
    },
    staleTime: 5 * 60_000,
    // O queryFn também lê IndexedDB, portanto deve correr sem rede.
    networkMode: "always",
    refetchOnReconnect: "always",
  });
}
