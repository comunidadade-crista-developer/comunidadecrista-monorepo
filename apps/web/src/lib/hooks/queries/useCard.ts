import { useQuery } from "@tanstack/react-query";
import { fetchCard } from "@/lib/api/cards";
import { ApiError } from "@/lib/api/client";
import { forgetCachedCard, readCachedCard } from "@/lib/db/cacheSync";

export const cardQueryKey = (slug: string) => ["card", slug] as const;

/** O servidor respondeu que não há ensinamento com este endereço. */
export function isCardNotFound(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.status === 404 || error.status === 400)
  );
}

export function useCard(slug: string) {
  return useQuery({
    queryKey: cardQueryKey(slug),
    queryFn: async () => {
      try {
        return await fetchCard(slug);
      } catch (err) {
        if (isCardNotFound(err)) {
          // Removido ou renomeado: não continuar a mostrar a cópia antiga.
          await forgetCachedCard(slug).catch(() => undefined);
          throw err;
        }
        const cached = await readCachedCard(slug);
        if (cached) return cached;
        throw err;
      }
    },
    staleTime: 5 * 60_000,
    networkMode: "always",
    refetchOnReconnect: "always",
    retry: (count, err) => !isCardNotFound(err) && count < 1,
    enabled: slug.length > 0,
  });
}
