import { request } from "@playwright/test";
import { E2E_API_URL } from "./environment";

export default async function globalSetup() {
  const api = await request.newContext();
  try {
    const health = await api.get(`${E2E_API_URL}/health/deep`);
    if (!health.ok()) throw new Error("API E2E indisponível.");
    const body = await health.json();
    if (
      body.version !== "e2e-local" ||
      body.status !== "ok" ||
      body.checks?.db !== "ok" ||
      body.checks?.redis !== "ok"
    ) {
      throw new Error(
        "API E2E não está isolada ou PostgreSQL/Redis indisponível.",
      );
    }

    const response = await api.get(`${E2E_API_URL}/gospel-cards`);
    if (!response.ok())
      throw new Error("Não foi possível carregar o seed E2E.");
    const { cards } = (await response.json()) as { cards: { slug: string }[] };
    if (!cards.some((card) => card.slug === "profecias-da-vinda-do-messias")) {
      throw new Error(
        "Seed E2E incompleto: falta o ensinamento usado nos testes offline.",
      );
    }
  } finally {
    await api.dispose();
  }
}
