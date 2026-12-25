import { useQuery } from "@tanstack/react-query";
import { fetchCard } from "@/lib/api/cards";
import { readCachedCard } from "@/lib/db/cacheSync";

export const cardQueryKey = (slug: string) => ["card", slug] as const;

export function useCard(slug: string) {
  return useQuery({
    queryKey: cardQueryKey(slug),
    queryFn: async () => {
      try {
        return await fetchCard(slug);
      } catch (err) {
        const cached = await readCachedCard(slug);
        if (cached) return cached;
        throw err;
      }
    },
    staleTime: 5 * 60_000,
    enabled: slug.length > 0,
  });
}
