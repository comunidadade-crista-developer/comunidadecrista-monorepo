import type { RegisterRequest, UserPublic } from '@comunidade/shared';
import { useCallback } from 'react';
import * as authApi from '../api/auth';
import { tokenStorage } from '../auth/tokenStorage';
import { useAuthStore } from '../stores/authStore';

export interface RegisterResult {
  recoveryCode: string;
  recoveryCodeWarning: string;
  user: UserPublic;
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
      useAuthStore.getState().setAuthenticated(
        { id: user.id, username: user.username, role: user.role },
        accessToken,
      );
    } catch {
      await tokenStorage.clear();
      useAuthStore.getState().setUnauthenticated();
    }
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const res = await authApi.login(username, password);
    await tokenStorage.setAccess(res.accessToken);
    await tokenStorage.setRefresh(res.refreshToken);
    useAuthStore.getState().setAuthenticated(res.user, res.accessToken);
    return res.user;
  }, []);

  const register = useCallback(
    async (payload: RegisterRequest): Promise<RegisterResult> => {
      const res = await authApi.register(payload);
      await tokenStorage.setAccess(res.accessToken);
      await tokenStorage.setRefresh(res.refreshToken);
      useAuthStore.getState().setAuthenticated(res.user, res.accessToken);
      return {
        recoveryCode: res.recoveryCode,
        recoveryCodeWarning: res.recoveryCodeWarning,
        user: res.user,
      };
    },
    [],
  );

  const logout = useCallback(async () => {
    const refreshToken = await tokenStorage.getRefresh();
    // Limpar localmente mesmo se o servidor falhar
    await tokenStorage.clear();
    useAuthStore.getState().clear();
    if (refreshToken) {
      try {
        await authApi.logout(refreshToken);
      } catch {
        /* offline ou servidor em baixo — local já está limpo */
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