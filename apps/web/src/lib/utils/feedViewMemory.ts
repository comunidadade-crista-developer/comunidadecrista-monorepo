import type { CategorySelection } from "@/components/content/CategoryFilter";
import type { PostFilter } from "@/lib/api/posts";
import { tokenStorage } from "@/lib/auth/tokenStorage";
import { useAuthStore } from "@/lib/stores/authStore";

export interface FeedView {
  filter: PostFilter;
  category: CategorySelection;
  scroll: number;
  pageScroll: number;
}

const initialFeedView: FeedView = {
  filter: "recent",
  category: "all",
  scroll: 0,
  pageScroll: 0,
};

// Só em memória, nunca na URL ou IndexedDB. Uma nova sessão não herda filtros.
let remembered: { session: string; view: FeedView } | undefined;
useAuthStore.subscribe((state) => {
  if (
    state.status === "unauthenticated" ||
    remembered?.session !== tokenStorage.bound()
  ) {
    remembered = undefined;
  }
});

export function readFeedView(session: string | null): FeedView {
  return session && remembered?.session === session
    ? remembered.view
    : initialFeedView;
}

export function rememberFeedView(
  session: string | null,
  patch: Partial<FeedView>,
): void {
  if (!session || tokenStorage.bound() !== session) return;
  remembered = { session, view: { ...readFeedView(session), ...patch } };
}
