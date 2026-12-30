import type { UserPublic } from "@comunidade/shared";
import { create } from "zustand";

export type AuthStatus =
  "idle" | "loading" | "authenticated" | "unauthenticated";

interface AuthState {
  user: UserPublic | null;
  accessToken: string | null;
  status: AuthStatus;

  setLoading: () => void;
  setAuthenticated: (user: UserPublic, accessToken: string) => void;
  setUnauthenticated: () => void;
  setAccessToken: (accessToken: string) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  status: "idle",

  setLoading: () => set({ status: "loading" }),

  setAuthenticated: (user, accessToken) =>
    set({ user, accessToken, status: "authenticated" }),

  setUnauthenticated: () =>
    set({ user: null, accessToken: null, status: "unauthenticated" }),

  setAccessToken: (accessToken) => set({ accessToken }),

  clear: () =>
    set({ user: null, accessToken: null, status: "unauthenticated" }),
}));
