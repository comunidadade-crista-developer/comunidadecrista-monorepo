import type { z } from 'zod';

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
}

export async function apiRequest<TSchema extends z.ZodTypeAny>(
  path: string,
  opts: RequestOptions<TSchema> = {},
): Promise<z.infer<TSchema>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(opts.headers ?? {}),
  };

  // Access token vai ser injectado em E8 via interceptor. E7 não envia auth.
  const res = await fetch(`${API_URL}${path}`, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    signal: opts.signal,
  });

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

  const data = (await res.json()) as unknown;
  if (opts.schema) return opts.schema.parse(data) as z.infer<TSchema>;
  return data as z.infer<TSchema>;
}