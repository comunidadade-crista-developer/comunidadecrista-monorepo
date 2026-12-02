import { request } from '@playwright/test';

const API_URL = process.env.VITE_API_URL ?? 'http://localhost:3000';

export default async function globalSetup() {
  const api = await request.newContext();
  try {
    const res = await api.get(`${API_URL}/health`);
    if (!res.ok()) {
      throw new Error(
        `Backend não responde em ${API_URL}/health (${res.status()}). ` +
          'Arranca o backend: pnpm --filter @comunidade/api dev',
      );
    }
  } catch (err) {
    if (err instanceof Error) throw err;
    throw new Error(
      `Não foi possível contactar o backend em ${API_URL}. ` +
        'Arranca o backend: pnpm --filter @comunidade/api dev',
    );
  } finally {
    await api.dispose();
  }
}