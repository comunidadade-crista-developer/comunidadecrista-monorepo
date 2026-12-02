import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db/dexie';

export interface ReadStateValues {
  read: boolean;
  understood: boolean;
}

const DEFAULT: ReadStateValues = { read: false, understood: false };

export function useReadState(slug: string) {
  const state = useLiveQuery(
    async () => (await db.readState.get(slug)) ?? null,
    [slug],
  );

  async function upsert(patch: Partial<ReadStateValues>) {
    const current = (await db.readState.get(slug)) ?? {
      slug,
      read: false,
      understood: false,
      updatedAt: Date.now(),
    };
    await db.readState.put({
      ...current,
      ...patch,
      slug,
      updatedAt: Date.now(),
    });
  }

  return {
    read: state?.read ?? DEFAULT.read,
    understood: state?.understood ?? DEFAULT.understood,
    isLoading: state === undefined,
    setRead: (v: boolean) => upsert({ read: v }),
    setUnderstood: (v: boolean) => upsert({ understood: v }),
  };
}

/**
 * Leitura em massa (para a lista de cards).
 * Retorna um Map<slug, { read, understood }>.
 */
export function useReadStates(slugs: string[]): Map<string, ReadStateValues> {
  const joined = slugs.join(',');
  const map = useLiveQuery(
    async () => {
      if (slugs.length === 0) return new Map<string, ReadStateValues>();
      const rows = await db.readState.where('slug').anyOf(slugs).toArray();
      return new Map(rows.map((r) => [r.slug, { read: r.read, understood: r.understood }]));
    },
    [joined],
  );
  return map ?? new Map();
}