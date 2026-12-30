/** Credenciais partilhadas; todas as escritas cooperantes usam o mesmo Web Lock. */
import { authCache } from "./authCache";
import type { UserPublic } from "@comunidade/shared";

const ACCESS_KEY = "cc:access";
const REFRESH_KEY = "cc:refresh";
export const SESSION_KEY = "cc:session";
let bound: string | null = null;

export function withSessionWrite<T>(work: () => T): Promise<T> {
  if (!navigator.locks)
    return Promise.reject(new Error("Sessões requerem Web Locks."));
  return navigator.locks.request("comunidade-crista:session:write", work);
}

export const tokenStorage = {
  bound: () => bound,
  bind(id: string | null) {
    bound = id;
  },
  /** Ler o par sob o lock de escrita, nunca através de duas operações assíncronas. */
  read() {
    return {
      access: localStorage.getItem(ACCESS_KEY),
      refresh: localStorage.getItem(REFRESH_KEY),
    };
  },
  matches(id: string | null) {
    return localStorage.getItem(SESSION_KEY) === id;
  },
  // Migração da sessão existente, dentro do lock de escrita.
  initialise() {
    if (!localStorage.getItem(SESSION_KEY))
      localStorage.setItem(SESSION_KEY, crypto.randomUUID());
    return localStorage.getItem(SESSION_KEY)!;
  },
  replace(access: string, refresh: string, user: UserPublic) {
    const id = crypto.randomUUID();
    localStorage.setItem(SESSION_KEY, id);
    localStorage.setItem(ACCESS_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
    authCache.set(user);
    bound = id;
    return id;
  },
  commitRefresh(access: string, refresh: string) {
    localStorage.setItem(ACCESS_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
  },
  // A geração muda mesmo quando já não existem credenciais.
  clear() {
    const refresh = localStorage.getItem(REFRESH_KEY);
    localStorage.setItem(SESSION_KEY, crypto.randomUUID());
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    authCache.clear();
    bound = null;
    return refresh;
  },
};
