import { useQueryClient } from "@tanstack/react-query";
import type { ChangeUsernameRequest } from "@comunidade/shared";
import { changeUsername } from "@/lib/api/account";
import { ApiError } from "@/lib/api/client";
import { tokenStorage, withSessionWrite } from "@/lib/auth/tokenStorage";
import { authCache } from "@/lib/auth/authCache";
import { getActiveOwnerId } from "@/lib/auth/sessionOwner";
import { useAuthStore } from "@/lib/stores/authStore";
import { postsOwnerKey } from "../queries/postsKeys";

export function useChangeUsername() {
  const client = useQueryClient();
  return async (ownerId: string, body: ChangeUsernameRequest) => {
    if (!navigator.onLine || getActiveOwnerId() !== ownerId)
      throw new ApiError(0, "account_changed");
    const session = tokenStorage.bound();
    const { user } = await changeUsername(ownerId, body);
    await withSessionWrite(() => {
      if (
        !session ||
        tokenStorage.bound() !== session ||
        !tokenStorage.matches(session) ||
        user.id !== ownerId ||
        getActiveOwnerId() !== ownerId
      )
        throw new ApiError(0, "account_changed");
      authCache.set(user);
      useAuthStore.setState({ user });
    });
    const queryKey = postsOwnerKey(ownerId);
    void client
      .cancelQueries({ queryKey })
      .then(() => {
        if (tokenStorage.bound() === session && getActiveOwnerId() === ownerId)
          return client.invalidateQueries({ queryKey });
      })
      .catch(() => {});
  };
}
