import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db/dexie";
import { useStudyOwner } from "./useStudyOwner";

export function useStudyProgressSummary() {
  const ownerId = useStudyOwner();
  const result = useLiveQuery(async () => {
    const rows = ownerId
      ? await db.studyProgress.where("ownerId").equals(ownerId).toArray()
      : [];
    return {
      ownerId,
      read: rows.filter((r) => r.read).length,
      understood: rows.filter((r) => r.confirmedUnderstanding).length,
    };
  }, [ownerId]);
  const current = result?.ownerId === ownerId ? result : undefined;
  return {
    read: current?.read ?? 0,
    understood: current?.understood ?? 0,
    isLoading: !!ownerId && !current,
  };
}
