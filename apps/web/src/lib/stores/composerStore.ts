import type { PostCategory } from "@comunidade/shared";
import { create } from "zustand";

export interface ComposerPrefill {
  gospelCardSlug?: string;
  title?: string;
  content?: string;
  category?: PostCategory;
  /** Partilha recusada que esta substitui; é apagada depois de a nova ficar guardada. */
  replacesOpId?: string;
}

interface ComposerState {
  isOpen: boolean;
  prefill: ComposerPrefill | null;
  open: (prefill?: ComposerPrefill) => void;
  close: () => void;
}

export const useComposerStore = create<ComposerState>((set) => ({
  isOpen: false,
  prefill: null,
  open: (prefill) => set({ isOpen: true, prefill: prefill ?? null }),
  close: () => set({ isOpen: false, prefill: null }),
}));
