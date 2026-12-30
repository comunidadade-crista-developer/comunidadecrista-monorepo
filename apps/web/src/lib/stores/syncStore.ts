import { create } from "zustand";

export type SyncStatusValue = "idle" | "syncing" | "error";

interface SyncState {
  status: SyncStatusValue;
  pendingCount: number;
  failedCount: number;
  lastSyncAt: number | null;
  lastError: string | null;
  isOnline: boolean;

  setStatus: (status: SyncStatusValue) => void;
  setCounts: (pending: number, failed: number) => void;
  setLastSyncAt: (ts: number) => void;
  setLastError: (err: string | null) => void;
  setOnline: (online: boolean) => void;
  reset: () => void;
}

const initialState = {
  status: "idle" as SyncStatusValue,
  pendingCount: 0,
  failedCount: 0,
  lastSyncAt: null as number | null,
  lastError: null as string | null,
  isOnline: typeof navigator === "undefined" ? true : navigator.onLine,
};

export const useSyncStore = create<SyncState>((set) => ({
  ...initialState,

  setStatus: (status) => set({ status }),
  setCounts: (pendingCount, failedCount) => set({ pendingCount, failedCount }),
  setLastSyncAt: (lastSyncAt) => set({ lastSyncAt }),
  setLastError: (lastError) => set({ lastError }),
  setOnline: (isOnline) => set({ isOnline }),
  reset: () => set(initialState),
}));
