import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ApiError } from "@/lib/api/client";
import { getActiveOwnerId } from "@/lib/auth/sessionOwner";
import { postsOwnerKey } from "@/lib/hooks/queries/postsKeys";
import { reportsOwnerKey } from "@/lib/hooks/queries/useOwnReports";

const DeniedContext = createContext<(error: ApiError) => void>(() => {});
export const useAdminDenied = () => useContext(DeniedContext);
const CommunityInvalidationContext = createContext<(ownerId: string) => void>(
  () => {},
);
export const useAdminCommunityInvalidation = () =>
  useContext(CommunityInvalidationContext);

/** Cache exclusivamente em memória, limitada ao período de acesso confirmado. */
export function AdminQueryScope({
  children,
  onDenied,
}: {
  children: ReactNode;
  onDenied: (error: ApiError) => void;
}) {
  const community = useQueryClient();
  // Só invalidar as chaves da conta activa; nunca copiar conteúdo administrativo
  // para o cliente público nem modificar páginas persistidas no IndexedDB.
  const invalidateCommunity = useCallback(
    (ownerId: string) => {
      if (getActiveOwnerId() !== ownerId) return;
      void community.invalidateQueries({
        queryKey: postsOwnerKey(ownerId),
        refetchType: "none",
      });
      void community.invalidateQueries({
        queryKey: reportsOwnerKey(ownerId),
        refetchType: "none",
      });
    },
    [community],
  );
  const mounted = useRef(true);
  const [client] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({
          onError: (error) => {
            if (
              mounted.current &&
              error instanceof ApiError &&
              (error.status === 403 || error.status === 401)
            )
              onDenied(error);
          },
        }),
        defaultOptions: {
          queries: {
            retry: false,
            gcTime: 0,
            staleTime: 0,
            networkMode: "always",
            refetchOnWindowFocus: "always",
          },
        },
      }),
  );
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // StrictMode repete a montagem dos efeitos em DEV. Não destruir a cache
      // da montagem que continua activa; numa saída real, cancelar e limpar.
      queueMicrotask(() => {
        if (mounted.current) return;
        void client.cancelQueries();
        client.clear();
      });
    };
  }, [client]);
  return (
    <DeniedContext.Provider value={onDenied}>
      <CommunityInvalidationContext.Provider value={invalidateCommunity}>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </CommunityInvalidationContext.Provider>
    </DeniedContext.Provider>
  );
}
