import { useAuthStore } from "../stores/authStore";
import { useComposerStore } from "../stores/composerStore";
import { useTransientAuthStore } from "../stores/transientAuthStore";
import { syncManager } from "../sync/syncManager";
import { tokenStorage } from "./tokenStorage";

/** Limpa apenas este separador, nunca as credenciais de outro nem os dados offline. */
export function clearLocalAuthState() {
  tokenStorage.bind(null);
  syncManager.stop();
  useComposerStore.getState().close();
  useTransientAuthStore.getState().setPendingRecoveryCode(null);
  useTransientAuthStore.getState().setDeletionPurgeAt(null);
  useAuthStore.getState().clear();
}
