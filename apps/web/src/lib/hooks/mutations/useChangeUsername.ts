import { useQueryClient } from '@tanstack/react-query';
import type { ChangeUsernameRequest } from '@comunidade/shared';
import { changeUsername } from '@/lib/api/account';
import { ApiError } from '@/lib/api/client';
import { authCache } from '@/lib/auth/authCache';
import { getActiveOwnerId } from '@/lib/auth/sessionOwner';
import { useAuthStore } from '@/lib/stores/authStore';
import { postsOwnerKey } from '../queries/postsKeys';

export function useChangeUsername() {
  const client = useQueryClient();
  return async (ownerId: string, body: ChangeUsernameRequest) => {
    if (!navigator.onLine || getActiveOwnerId() !== ownerId) throw new ApiError(0, 'account_changed');
    const { user } = await changeUsername(ownerId, body);
    if (user.id !== ownerId || getActiveOwnerId() !== ownerId) throw new ApiError(0, 'account_changed');
    // Preservar a sessão e os tokens actuais; o identificador da conta não muda.
    authCache.set(user);
    useAuthStore.setState({ user });
    const queryKey = postsOwnerKey(ownerId);
    void client.cancelQueries({ queryKey }).then(() => {
      if (getActiveOwnerId() === ownerId) return client.invalidateQueries({ queryKey });
    }).catch(() => {});
  };
}
