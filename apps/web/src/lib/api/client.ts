import type { z } from "zod";
import { tokenStorage, withSessionWrite } from "../auth/tokenStorage";
import { refreshAccessToken } from "./auth";
import { accessTokenSubject, getActiveOwnerId } from "../auth/sessionOwner";
import { clearLocalAuthState } from "../auth/localSession";

const API_URL = import.meta.env.VITE_API_URL ?? "";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message?: string,
    /** Segundos indicados pelo cabeçalho Retry-After (429). */
    public readonly retryAfter?: number,
  ) {
    super(message ?? code);
    this.name = "ApiError";
  }
}

export interface RequestOptions<TSchema extends z.ZodTypeAny> {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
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

/** Serializa refreshes da mesma geração, incluindo entre separadores. */
export async function ensureRefreshed(
  session: string,
  previousRefresh: string,
): Promise<string> {
  return navigator.locks.request(
    `comunidade-crista:session:refresh:${session}`,
    async () => {
      const snapshot = await withSessionWrite(() => {
        assertSession(session);
        return tokenStorage.read();
      });
      if (
        snapshot.refresh !== previousRefresh &&
        snapshot.access &&
        snapshot.refresh
      )
        return snapshot.access;
      try {
        if (!snapshot.refresh) throw new ApiError(401, "session_expired");
        const { accessToken, refreshToken } = await refreshAccessToken(
          snapshot.refresh,
        );
        return await withSessionWrite(() => {
          assertSession(session);
          if (tokenStorage.read().refresh !== snapshot.refresh)
            throw new ApiError(0, "account_changed");
          if (
            snapshot.access &&
            accessTokenSubject(snapshot.access) !==
              accessTokenSubject(accessToken)
          )
            throw new ApiError(0, "account_changed");
          tokenStorage.commitRefresh(accessToken, refreshToken);
          return accessToken;
        });
      } catch (err) {
        if (!(err instanceof ApiError) || err.status !== 401) {
          assertSession(session);
          throw err;
        }
        await withSessionWrite(() => {
          assertSession(session);
          if (tokenStorage.read().refresh !== snapshot.refresh)
            throw new ApiError(0, "account_changed");
          tokenStorage.clear();
          clearLocalAuthState();
        });
        throw new ApiError(401, "session_expired");
      }
    },
  );
}

function assertSession(session: string | null) {
  if (
    tokenStorage.bound() !== session ||
    (session !== null && !tokenStorage.matches(session))
  ) {
    throw new ApiError(0, "account_changed");
  }
}

export async function apiRequest<TSchema extends z.ZodTypeAny>(
  path: string,
  opts: RequestOptions<TSchema> = {},
): Promise<z.infer<TSchema>> {
  const session = tokenStorage.bound();
  let sentRefresh: string | null = null;
  const doFetch = async (): Promise<Response> => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(opts.headers ?? {}),
    };

    if (!opts.skipAuth) {
      const access = await withSessionWrite(() => {
        assertSession(session);
        const snapshot = tokenStorage.read();
        sentRefresh = session ? snapshot.refresh : null;
        return session ? snapshot.access : null;
      });
      assertSession(session);
      if (
        opts.expectedOwnerId &&
        (getActiveOwnerId() !== opts.expectedOwnerId ||
          accessTokenSubject(access) !== opts.expectedOwnerId)
      ) {
        throw new ApiError(0, "account_changed");
      }
      if (access) headers.Authorization = `Bearer ${access}`;
    }

    try {
      return await fetch(`${API_URL}${path}`, {
        method: opts.method ?? "GET",
        headers,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        signal: opts.signal,
        keepalive: opts.keepalive,
        cache: opts.cache,
      });
    } catch (err) {
      if (!opts.skipAuth) assertSession(session);
      throw err;
    }
  };

  let res = await doFetch();

  if (!opts.skipAuth) assertSession(session);

  if (res.status === 401 && !opts.skipAuth && !opts.skipAuthRetry) {
    if (opts.signal?.aborted) throw new ApiError(0, "aborted");

    if (!session || !sentRefresh) throw new ApiError(401, "session_expired");
    await ensureRefreshed(session, sentRefresh);
    if (opts.signal?.aborted) throw new ApiError(0, "aborted");
    res = await doFetch();
    assertSession(session);
  }

  if (!res.ok) {
    let code = `http_${res.status}`;
    try {
      const parsed = (await res.json()) as { error?: string };
      if (parsed.error) code = parsed.error;
    } catch {
      /* resposta sem body JSON */
    }
    if (!opts.skipAuth) assertSession(session);
    const retryAfter = Number(res.headers.get("Retry-After"));
    throw new ApiError(
      res.status,
      code,
      undefined,
      Number.isInteger(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
    );
  }

  if (res.status === 204) {
    return undefined as z.infer<TSchema>;
  }

  const data = (await res.json().finally(() => {
    if (!opts.skipAuth) assertSession(session);
  })) as unknown;
  if (opts.schema) return opts.schema.parse(data) as z.infer<TSchema>;
  return data as z.infer<TSchema>;
}
