import { useLiveQuery } from "dexie-react-hooks";
import { getActiveOwnerId } from "../auth/sessionOwner";
import { ownedOutbox } from "../db/ownedOutbox";
import { useAuthStore } from "../stores/authStore";

export function useOwnedOutbox() {
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const status = useAuthStore((s) => s.status);
  const ownerId =
    status === "authenticated" && getActiveOwnerId() === userId ? userId : null;

  const result = useLiveQuery(
    async () => ({
      ownerId,
      ops: ownerId ? await ownedOutbox(ownerId).toArray() : [],
    }),
    [ownerId],
  );

  // useLiveQuery pode devolver o resultado anterior enquanto carrega.
  const current = result?.ownerId === ownerId ? result : undefined;
  return { ops: current?.ops ?? [], isLoading: !!ownerId && !current };
}
