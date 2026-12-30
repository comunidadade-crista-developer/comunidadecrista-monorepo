import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db/dexie";
import {
  updateStudyProgress,
  type ReadStateValues,
} from "@/lib/db/studyProgress";
import { useStudyOwner } from "./useStudyOwner";

export type { ReadStateValues } from "@/lib/db/studyProgress";

export function useReadState(slug: string) {
  const ownerId = useStudyOwner();
  const result = useLiveQuery(
    async () => ({
      ownerId,
      slug,
      state: ownerId ? await db.studyProgress.get([ownerId, slug]) : undefined,
    }),
    [ownerId, slug],
  );
  const current =
    result?.ownerId === ownerId && result?.slug === slug ? result : undefined;
  async function upsert(patch: Pick<ReadStateValues, "read">) {
    if (ownerId) await updateStudyProgress(ownerId, slug, patch);
  }
  return {
    read: current?.state?.read ?? false,
    understood: current?.state?.confirmedUnderstanding ?? false,
    inReview: current?.state?.understandingInReview ?? false,
    isLoading: !!ownerId && !current,
    setRead: (v: boolean) => upsert({ read: v }),
  };
}

export function useReadStates(slugs: string[]) {
  const ownerId = useStudyOwner();
  const joined = JSON.stringify(slugs);
  const result = useLiveQuery(async () => {
    const rows =
      ownerId && slugs.length > 0
        ? await db.studyProgress
            .where("[ownerId+slug]")
            .anyOf(slugs.map((slug) => [ownerId, slug]))
            .toArray()
        : [];
    return {
      ownerId,
      joined,
      map: new Map(
        rows.map((r) => [
          r.slug,
          { read: r.read, understood: r.confirmedUnderstanding ?? false },
        ]),
      ),
    };
  }, [ownerId, joined]);
  if (!result || result.ownerId !== ownerId || result.joined !== joined)
    return { states: new Map<string, ReadStateValues>(), ready: !ownerId };
  return { states: result.map, ready: true };
}
