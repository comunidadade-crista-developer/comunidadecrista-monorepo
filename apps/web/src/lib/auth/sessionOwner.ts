import { tokenStorage } from "./tokenStorage";
import { authCache } from "./authCache";
import { useAuthStore } from "../stores/authStore";

/** Não autoriza no servidor; impede misturar a sessão local de duas contas. */
export function getActiveOwnerId(): string | null {
  const { status, user } = useAuthStore.getState();
  if (
    !tokenStorage.bound() ||
    !tokenStorage.matches(tokenStorage.bound()) ||
    status !== "authenticated" ||
    !user
  )
    return null;
  return authCache.get()?.id === user.id ? user.id : null;
}

/** Lê apenas o subject para comparar identidades. A API valida a assinatura. */
export function accessTokenSubject(token: string | null): string | null {
  if (!token) return null;
  try {
    const segment = token.split(".")[1];
    if (!segment) return null;
    const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(
      atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")),
    ) as {
      sub?: unknown;
    };
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}
