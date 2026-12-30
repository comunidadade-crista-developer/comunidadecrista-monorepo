import { asc, eq, inArray } from "drizzle-orm";
import type { Executor } from "../db/client.js";
import { gospelCards, posts } from "../db/schema.js";
import type { GospelCard, NewGospelCard } from "../db/schema.js";

export function cardsRepo(db: Executor) {
  return {
    async list(): Promise<GospelCard[]> {
      return db.select().from(gospelCards).orderBy(asc(gospelCards.orderIndex));
    },

    async findBySlug(slug: string): Promise<GospelCard | null> {
      const [row] = await db
        .select()
        .from(gospelCards)
        .where(eq(gospelCards.slug, slug))
        .limit(1);
      return row ?? null;
    },

    async findByIds(ids: string[]): Promise<GospelCard[]> {
      if (ids.length === 0) return [];
      return db.select().from(gospelCards).where(inArray(gospelCards.id, ids));
    },

    async findBySlugs(slugs: string[]): Promise<GospelCard[]> {
      if (slugs.length === 0) return [];
      return db
        .select()
        .from(gospelCards)
        .where(inArray(gospelCards.slug, slugs));
    },

    async create(data: NewGospelCard): Promise<GospelCard> {
      const [row] = await db.insert(gospelCards).values(data).returning();
      return row!;
    },

    async upsertBySlug(data: NewGospelCard): Promise<GospelCard> {
      const [row] = await db
        .insert(gospelCards)
        .values(data)
        .onConflictDoUpdate({
          target: gospelCards.slug,
          set: conflictSet(data),
        })
        .returning();
      return row!;
    },

    /**
     * Endereços corrigidos: renomeia o cartão antigo (mantém o id e as partilhas) ou,
     * se o novo já existir, passa as partilhas para ele e remove o antigo. Idempotente.
     */
    async retireSlugs(
      renames: readonly { from: string; to: string }[],
    ): Promise<number> {
      return db.transaction(async (tx) => {
        const idOf = async (slug: string) => {
          const [row] = await tx
            .select({ id: gospelCards.id })
            .from(gospelCards)
            .where(eq(gospelCards.slug, slug))
            .limit(1);
          return row?.id;
        };
        let retired = 0;
        for (const { from, to } of renames) {
          const oldId = await idOf(from);
          if (!oldId) continue;
          const newId = await idOf(to);
          if (newId) {
            await tx
              .update(posts)
              .set({ gospelCardId: newId })
              .where(eq(posts.gospelCardId, oldId));
            await tx.delete(gospelCards).where(eq(gospelCards.id, oldId));
          } else {
            await tx
              .update(gospelCards)
              .set({ slug: to })
              .where(eq(gospelCards.id, oldId));
          }
          retired += 1;
        }
        return retired;
      });
    },

    async upsertMany(
      items: NewGospelCard[],
    ): Promise<{ created: number; updated: number }> {
      if (items.length === 0) return { created: 0, updated: 0 };
      return db.transaction(async (tx) => {
        const existing = await tx
          .select({ slug: gospelCards.slug })
          .from(gospelCards)
          .where(
            inArray(
              gospelCards.slug,
              items.map((i) => i.slug),
            ),
          );
        const known = new Set(existing.map((r) => r.slug));
        for (const data of items) {
          await tx
            .insert(gospelCards)
            .values(data)
            .onConflictDoUpdate({
              target: gospelCards.slug,
              set: conflictSet(data),
            });
        }
        const updated = items.filter((i) => known.has(i.slug)).length;
        return { created: items.length - updated, updated };
      });
    },
  };
}

function conflictSet(data: NewGospelCard) {
  return {
    title: data.title,
    gospelReference: data.gospelReference,
    summary: data.summary,
    otReferences: data.otReferences,
    ntReferences: data.ntReferences,
    orderIndex: data.orderIndex,
  };
}
