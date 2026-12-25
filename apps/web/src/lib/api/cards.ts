import { GospelCardListResponse, GospelCardResponse } from "@comunidade/shared";
import type { z } from "zod";
import { apiRequest } from "./client";

export type GospelCard = z.infer<
  typeof GospelCardListResponse
>["cards"][number];

export async function fetchCards(): Promise<GospelCard[]> {
  const res = await apiRequest("/gospel-cards", {
    schema: GospelCardListResponse,
    skipAuth: true,
  });
  return res.cards;
}

export async function fetchCard(
  slug: string,
  signal?: AbortSignal,
): Promise<GospelCard> {
  const res = await apiRequest(`/gospel-cards/${encodeURIComponent(slug)}`, {
    schema: GospelCardResponse,
    skipAuth: true,
    signal,
  });
  return res.card;
}
