import { create } from "zustand";

export interface PendingRecoveryCode {
  code: string;
  warning: string;
}

interface TransientAuthState {
  pendingRecoveryCode: PendingRecoveryCode | null;
  deletionPurgeAt: string | null;
  setDeletionPurgeAt: (v: string | null) => void;
  setPendingRecoveryCode: (v: PendingRecoveryCode | null) => void;
}

/**
 * Estado transitório entre páginas (não persiste). Usado para passar o código
 * de recuperação do registo/login para a página /recovery-code sem o expor na URL.
 * Se o utilizador recarregar, perde o código — tem de o regenerar mais tarde.
 */
export const useTransientAuthStore = create<TransientAuthState>((set) => ({
  pendingRecoveryCode: null,
  deletionPurgeAt: null,
  setDeletionPurgeAt: (v) => set({ deletionPurgeAt: v }),
  setPendingRecoveryCode: (v) => set({ pendingRecoveryCode: v }),
}));
