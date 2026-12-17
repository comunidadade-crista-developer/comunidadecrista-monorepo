import { ChangeUsernameResponse, type ChangeUsernameRequest } from '@comunidade/shared';
import { apiRequest } from './client';

export function changeUsername(ownerId: string, body: ChangeUsernameRequest) {
  return apiRequest('/users/me/username', {
    method: 'PATCH', body, schema: ChangeUsernameResponse,
    expectedOwnerId: ownerId, cache: 'no-store',
  });
}
