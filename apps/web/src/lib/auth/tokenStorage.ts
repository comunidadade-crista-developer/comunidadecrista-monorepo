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
  async clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};