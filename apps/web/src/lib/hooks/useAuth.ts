import type { UserPublic, RegisterRequest } from "@comunidade/shared";
import { useCallback } from "react";
import * as authApi from "../api/auth";
import { ApiError, ensureRefreshed } from "../api/client";
import { authCache } from "../auth/authCache";
import { tokenStorage, withSessionWrite } from "../auth/tokenStorage";
import { accessTokenSubject } from "../auth/sessionOwner";
import { useAuthStore } from "../stores/authStore";
import { clearLocalAuthState } from "../auth/localSession";
import { syncManager } from "../sync/syncManager";

export interface RegisterResult {
  recoveryCode: string;
  recoveryCodeWarning: string;
  user: UserPublic;
}

function isTransientAuthError(err: unknown): boolean {
  return (
    err instanceof TypeError ||
    (err instanceof ApiError && (err.status === 429 || err.status >= 500))
  );
}

function current(id: string) {
  return tokenStorage.bound() === id && tokenStorage.matches(id);
}

let boot: Promise<void> | undefined;
async function recoverSession() {
  useAuthStore.getState().setLoading();
  const { id, refresh } = await withSessionWrite(() => {
    const id = tokenStorage.initialise();
    tokenStorage.bind(id);
    return { id, refresh: tokenStorage.read().refresh };
  });
  try {
    if (!refresh) {
      await withSessionWrite(() => {
        if (current(id)) clearLocalAuthState();
      });
      return;
    }
    const access = await ensureRefreshed(id, refresh);
    if (!current(id)) return;
    const { user } = await authApi.me();
    await withSessionWrite(() => {
      if (!current(id)) return;
      if (accessTokenSubject(access) !== user.id)
        throw new ApiError(0, "account_changed");
      const publicUser = {
        id: user.id,
        username: user.username,
        role: user.role,
      };
      authCache.set(publicUser);
      useAuthStore.getState().setAuthenticated(publicUser, access);
      syncManager.start();
    });
  } catch (err) {
    await withSessionWrite(() => {
      if (!current(id)) return;
      const cached = authCache.get();
      if (
        isTransientAuthError(err) &&
        cached &&
        accessTokenSubject(tokenStorage.read().access) === cached.id
      ) {
        useAuthStore.getState().setAuthenticated(cached, "");
        syncManager.start();
        return;
      }
      tokenStorage.clear();
      clearLocalAuthState();
    });
  } finally {
    // Não depender da entrega imediata do evento storage durante o bootstrap.
    if (tokenStorage.bound() === id && !tokenStorage.matches(id))
      clearLocalAuthState();
  }
}

async function establish<
  T extends { accessToken: string; refreshToken: string; user: UserPublic },
>(request: () => Promise<T>): Promise<T> {
  const before = await withSessionWrite(() => tokenStorage.initialise());
  const res = await request();
  const accepted = await withSessionWrite(() => {
    if (!tokenStorage.matches(before)) return null;
    const replaced = tokenStorage.read().refresh;
    clearLocalAuthState();
    tokenStorage.replace(res.accessToken, res.refreshToken, res.user);
    useAuthStore.getState().setAuthenticated(res.user, res.accessToken);
    syncManager.start();
    return { replaced };
  });
  if (!accepted) {
    // Revogar apenas a família criada por este pedido rejeitado localmente.
    void authApi.logout(res.refreshToken).catch(() => {});
    throw new ApiError(0, "account_changed");
  }
  if (accepted.replaced && accepted.replaced !== res.refreshToken) {
    void authApi.logout(accepted.replaced).catch(() => {});
  }
  return res;
}

export function useAuth() {
  const store = useAuthStore();
  const bootstrap = useCallback(() => {
    if (!boot)
      boot = recoverSession()
        .catch(() => {
          if (useAuthStore.getState().status === "loading")
            clearLocalAuthState();
        })
        .finally(() => {
          boot = undefined;
        });
    return boot;
  }, []);
  const login = useCallback(
    (username: string, password: string) =>
      establish(() => authApi.login(username, password)),
    [],
  );
  const register = useCallback(
    async (payload: RegisterRequest): Promise<RegisterResult> => {
      const res = await establish(() => authApi.register(payload));
      return {
        recoveryCode: res.recoveryCode,
        recoveryCodeWarning: res.recoveryCodeWarning,
        user: res.user,
      };
    },
    [],
  );
  const logout = useCallback(async () => {
    const id = tokenStorage.bound();
    const refreshToken = await withSessionWrite(() => {
      if (!id || !current(id)) return null;
      const refresh = tokenStorage.clear();
      clearLocalAuthState();
      return refresh;
    });
    if (id && tokenStorage.bound() === id && !current(id))
      clearLocalAuthState();
    if (refreshToken && navigator.onLine)
      void authApi.logout(refreshToken).catch(() => {});
  }, []);
  return {
    status: store.status,
    user: store.user,
    accessToken: store.accessToken,
    isAuthenticated: store.status === "authenticated",
    isAdmin: store.user?.role === "admin",
    bootstrap,
    login,
    register,
    logout,
  };
}
