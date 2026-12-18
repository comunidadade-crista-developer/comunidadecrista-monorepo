import type { z } from 'zod';
import { tokenStorage } from '../auth/tokenStorage';
import { refreshAccessToken } from './auth';
import { accessTokenSubject, getActiveOwnerId } from '../auth/sessionOwner';
import { clearLocalAuthState } from '../auth/localSession';

const API_URL = import.meta.env.VITE_API_URL ?? '';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'ApiError';
  }
}

export interface RequestOptions<TSchema extends z.ZodTypeAny> {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  schema?: TSchema;
  signal?: AbortSignal;
  keepalive?: boolean;
  cache?: RequestCache;
  /** Salta auth e interceptor (usado em /auth/login, /auth/refresh, etc.). */
  skipAuth?: boolean;
  /** Não repetir uma operação de escrita nem após 401. */
  skipAuthRetry?: boolean;
  /** Não enviar um pedido personalizado com credenciais de outra conta. */
  expectedOwnerId?: string;
}

// Coalescer refresh apenas para o mesmo token, nunca entre sessões diferentes.
const refreshes = new Map<string, Promise<string>>();

async function ensureRefreshed(expectedOwnerId?: string): Promise<string> {
  const refresh = await tokenStorage.getRefresh();
  const access = await tokenStorage.getAccess();
  if (expectedOwnerId && (
    getActiveOwnerId() !== expectedOwnerId ||
    accessTokenSubject(access) !== expectedOwnerId
  )) {
    throw new ApiError(0, 'account_changed');
  }
  const ownerAtStart = getActiveOwnerId();
  if (!refresh) {
    // A sessão não tem credencial de renovação. Não apagar dados offline.
    if (ownerAtStart && (!access || accessTokenSubject(access) === ownerAtStart) && tokenStorage.clearIfRefreshMatches(null)) clearLocalAuthState();
    throw new ApiError(401, 'session_expired');
  }

  const existing = refreshes.get(refresh);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const { accessToken, refreshToken } = await refreshAccessToken(refresh);
      if (expectedOwnerId && (
        getActiveOwnerId() !== expectedOwnerId ||
        accessTokenSubject(accessToken) !== expectedOwnerId
      )) {
        throw new ApiError(0, 'account_changed');
      }
      if (!tokenStorage.commitRefresh(refresh, accessToken, refreshToken)) {
        throw new ApiError(0, 'account_changed');
      }
      return accessToken;
    } catch (err) {
      if (!(err instanceof ApiError) || err.status !== 401) throw err;
      // Só uma recusa explícita do refresh termina a sessão. Rede/5xx/429 não.
      if (!tokenStorage.clearIfRefreshMatches(refresh)) {
        throw new ApiError(0, 'account_changed');
      }
      if (ownerAtStart && accessTokenSubject(access) === ownerAtStart && getActiveOwnerId() === ownerAtStart) clearLocalAuthState();
      throw new ApiError(401, 'session_expired');
    } finally {
      refreshes.delete(refresh);
    }
  })();

  refreshes.set(refresh, promise);
  return promise;
}

export async function apiRequest<TSchema extends z.ZodTypeAny>(
  path: string,
  opts: RequestOptions<TSchema> = {},
): Promise<z.infer<TSchema>> {
  const doFetch = async (overrideAccess?: string): Promise<Response> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(opts.headers ?? {}),
    };

    if (!opts.skipAuth) {
      const access = overrideAccess ?? (await tokenStorage.getAccess());
      if (opts.expectedOwnerId && (
        getActiveOwnerId() !== opts.expectedOwnerId ||
        accessTokenSubject(access) !== opts.expectedOwnerId
      )) {
        throw new ApiError(0, 'account_changed');
      }
      if (access) headers.Authorization = `Bearer ${access}`;
    }

    return fetch(`${API_URL}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
      keepalive: opts.keepalive,
      cache: opts.cache,
    });
  };

  let res = await doFetch();

  if (res.status === 401 && !opts.skipAuth && !opts.skipAuthRetry) {
    if (opts.signal?.aborted) throw new ApiError(0, 'aborted');

    const newAccess = await ensureRefreshed(opts.expectedOwnerId);
    res = await doFetch(newAccess);
  }

  if (!res.ok) {
    let code = `http_${res.status}`;
    try {
      const parsed = (await res.json()) as { error?: string };
      if (parsed.error) code = parsed.error;
    } catch {
      /* resposta sem body JSON */
    }
    throw new ApiError(res.status, code);
  }

  if (res.status === 204) {
    return undefined as z.infer<TSchema>;
  }

  const data = (await res.json()) as unknown;
  if (opts.schema) return opts.schema.parse(data) as z.infer<TSchema>;
  return data as z.infer<TSchema>;
}