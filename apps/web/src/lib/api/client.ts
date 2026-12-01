import type { z } from 'zod';
import { tokenStorage } from '../auth/tokenStorage';
import { refreshAccessToken } from './auth';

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
  /** Salta auth e interceptor (usado em /auth/login, /auth/refresh, etc.). */
  skipAuth?: boolean;
}

let refreshPromise: Promise<string> | null = null;

async function ensureRefreshed(): Promise<string> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const { accessToken, refreshToken } = await refreshAccessToken();
      await tokenStorage.setAccess(accessToken);
      await tokenStorage.setRefresh(refreshToken);
      return accessToken;
    } catch (err) {
      await tokenStorage.clear();
      throw err;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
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
      if (access) headers.Authorization = `Bearer ${access}`;
    }

    return fetch(`${API_URL}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
    });
  };

  let res = await doFetch();

  if (res.status === 401 && !opts.skipAuth) {
    if (opts.signal?.aborted) throw new ApiError(0, 'aborted');

    try {
      const newAccess = await ensureRefreshed();
      res = await doFetch(newAccess);
    } catch {
      throw new ApiError(401, 'session_expired');
    }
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