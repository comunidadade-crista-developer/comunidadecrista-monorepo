import { apiRequest } from './client';

/** Não consulta nem guarda conteúdo administrativo para verificar o acesso. */
export async function verifyAdminSession(ownerId: string, signal: AbortSignal): Promise<void> {
  await apiRequest('/admin/session', { expectedOwnerId: ownerId, signal, cache: 'no-store' });
}
