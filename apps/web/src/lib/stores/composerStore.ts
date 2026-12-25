import { create } from "zustand";

export interface ComposerPrefill {
  gospelCardSlug?: string;
  title?: string;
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
