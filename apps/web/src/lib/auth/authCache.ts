import { UserPublic as UserPublicSchema } from "@comunidade/shared";

type UserPublic = ReturnType<typeof UserPublicSchema.parse>;

const KEY = "cc:user";

export const authCache = {
  get(): UserPublic | null {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      return UserPublicSchema.parse(JSON.parse(raw));
    } catch {
      return null;
    }
  },
  set(user: UserPublic): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(user));
    } catch {
      /* quota cheia ou modo privado — silencioso */
    }
  },
  clear(): void {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* idem */
    }
  },
};
