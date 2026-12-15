import type { UserPublic as UserPublicSchema, RegisterRequest } from '@comunidade/shared';
import { useCallback } from 'react';
import * as authApi from '../api/auth';
import { authCache } from '../auth/authCache';
import { tokenStorage } from '../auth/tokenStorage';
import { useAuthStore } from '../stores/authStore';
import { syncManager } from '../sync/syncManager';

type UserPublic = ReturnType<typeof UserPublicSchema.parse>;

export interface RegisterResult {
  recoveryCode: string;
  recoveryCodeWarning: string;
  user: UserPublic;
}

function isNetworkError(err: unknown): boolean {
  return err instanceof TypeError;
}

export function useAuth() {
  const store = useAuthStore();

  const bootstrap = useCallback(async () => {
    useAuthStore.getState().setLoading();
    const refreshToken = await tokenStorage.getRefresh();
    if (!refreshToken) {
      useAuthStore.getState().setUnauthenticated();
      return;
    }

    try {
      const { accessToken, refreshToken: newRefresh } = await authApi.refreshAccessToken();
      await tokenStorage.setAccess(accessToken);
      await tokenStorage.setRefresh(newRefresh);

      const { user } = await authApi.me();
      const publicUser: UserPublic = {
        id: user.id,
        username: user.username,
        role: user.role,
      };
      authCache.set(publicUser);
      useAuthStore.getState().setAuthenticated(publicUser, accessToken);
      syncManager.start()
    
    } catch (err) {
      if (isNetworkError(err)) {
        const cached = authCache.get();

        if (cached) {
          useAuthStore.getState().setAuthenticated(cached, '');
          syncManager.start();
          return;
        }
      }

      await tokenStorage.clear();
      authCache.clear();
      useAuthStore.getState().setUnauthenticated();
    }

  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const res = await authApi.login(username, password);
    syncManager.stop();
    await tokenStorage.setAccess(res.accessToken);
    await tokenStorage.setRefresh(res.refreshToken);
    authCache.set(res.user);
    useAuthStore.getState().setAuthenticated(res.user, res.accessToken);
    syncManager.start();
    return res;
  }, []);

  const register = useCallback(
    async (payload: RegisterRequest): Promise<RegisterResult> => {
      const res = await authApi.register(payload);
      syncManager.stop();
      await tokenStorage.setAccess(res.accessToken);
      await tokenStorage.setRefresh(res.refreshToken);
      authCache.set(res.user);
      useAuthStore.getState().setAuthenticated(res.user, res.accessToken);
      syncManager.start();
      return {
        recoveryCode: res.recoveryCode,
        recoveryCodeWarning: res.recoveryCodeWarning,
        user: res.user,
      };
    },
    [],
  );

  const logout = useCallback(async () => {
    syncManager.stop();
    const refreshToken = await tokenStorage.getRefresh();
    await tokenStorage.clear();
    authCache.clear();
    useAuthStore.getState().clear();
    if (refreshToken) {
      try {
        await authApi.logout(refreshToken);
      } catch {
        /* offline ou servidor em baixo */
      }
    }
  }, []);

  return {
    status: store.status,
    user: store.user,
    accessToken: store.accessToken,
    isAuthenticated: store.status === 'authenticated',
    isAdmin: store.user?.role === 'admin',
    bootstrap,
    login,
    register,
    logout,
  };
}