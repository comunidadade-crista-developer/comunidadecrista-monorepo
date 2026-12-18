import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ApiError } from '@/lib/api/client';

/** Cache exclusivamente em memória, limitada ao período de acesso confirmado. */
export function AdminQueryScope({ children, onDenied }: { children: ReactNode; onDenied: (error: ApiError) => void }) {
  const mounted = useRef(true);
  const [client] = useState(() => new QueryClient({
    queryCache: new QueryCache({ onError: (error) => {
      if (mounted.current && error instanceof ApiError && (error.status === 403 || error.status === 401)) onDenied(error);
    } }),
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0, networkMode: 'always', refetchOnWindowFocus: 'always' } },
  }));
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
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
