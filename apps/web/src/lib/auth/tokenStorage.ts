/**
 * Abstracção sobre o armazenamento de tokens.
 *
 * MVP: localStorage. Trade-off documentado em ADR (XSS-readível, mas refresh
 * rotativo + detecção de reuso do servidor são a mitigação principal).
 *
 * Pós-MVP: substituir por IndexedDB cifrado com WebCrypto, sem mudar callers.
 */
export interface TokenStorage {
  getAccess(): Promise<string | null>;
  setAccess(token: string | null): Promise<void>;
  getRefresh(): Promise<string | null>;
  setRefresh(token: string | null): Promise<void>;
  clear(): Promise<void>;
  takeRefreshAndClear(): string | null;
  commitRefresh(expected: string, access: string, refresh: string): boolean;
  clearIfRefreshMatches(expected: string | null): boolean;
}

const ACCESS_KEY = 'cc:access';
const REFRESH_KEY = 'cc:refresh';

export const tokenStorage: TokenStorage = {
  async getAccess() {
    return localStorage.getItem(ACCESS_KEY);
  },
  async setAccess(token) {
    if (token) localStorage.setItem(ACCESS_KEY, token);
    else localStorage.removeItem(ACCESS_KEY);
  },
  async getRefresh() {
    return localStorage.getItem(REFRESH_KEY);
  },
  async setRefresh(token) {
    if (token) localStorage.setItem(REFRESH_KEY, token);
    else localStorage.removeItem(REFRESH_KEY);
  },
  commitRefresh(expected, access, refresh) {
    if (localStorage.getItem(REFRESH_KEY) !== expected) return false;
    localStorage.setItem(ACCESS_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
    return true;
  },
  clearIfRefreshMatches(expected) {
    if (localStorage.getItem(REFRESH_KEY) !== expected) return false;
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    return true;
  },
  takeRefreshAndClear() {
    const refresh = localStorage.getItem(REFRESH_KEY);
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    return refresh;
  },
  async clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};