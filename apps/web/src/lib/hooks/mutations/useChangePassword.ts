import type { ChangePasswordRequest } from '@comunidade/shared';
import { changePassword } from '@/lib/api/account';
import { ApiError } from '@/lib/api/client';
import { getActiveOwnerId } from '@/lib/auth/sessionOwner';
import { useAuth } from '@/lib/hooks/useAuth';

export function useChangePassword() {
  const { logout } = useAuth();
  return async (ownerId: string, body: ChangePasswordRequest) => {
    if (!navigator.onLine || getActiveOwnerId() !== ownerId) throw new ApiError(0, 'account_changed');
    await changePassword(ownerId, body);
    // A API já revogou os refresh tokens. Não terminar a sessão de outra conta.
    if (getActiveOwnerId() === ownerId) await logout();
  };
}
