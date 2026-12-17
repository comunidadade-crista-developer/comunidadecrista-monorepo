import { authCache } from './authCache';
import { useAuthStore } from '../stores/authStore';
import { useComposerStore } from '../stores/composerStore';
import { useTransientAuthStore } from '../stores/transientAuthStore';

/** Limpa só a sessão e o estado transitório, nunca outbox ou progresso. */
export function clearLocalAuthState() {
  authCache.clear();
  useComposerStore.getState().close();
  useTransientAuthStore.getState().setPendingRecoveryCode(null);
  useAuthStore.getState().clear();
}
