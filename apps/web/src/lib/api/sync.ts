import {
  SyncRequest,
  SyncResponse,
  type SyncOperation,
  type SyncResult,
} from "@comunidade/shared";
import { apiRequest } from "./client";

export interface BatchSyncResult {
  results: SyncResult[];
  serverTime: string;
}

export async function postSync(
  operations: SyncOperation[],
  ownerId: string,
): Promise<BatchSyncResult> {
  const body = SyncRequest.parse({ operations });
  const res = await apiRequest("/sync", {
    method: "POST",
    body,
    schema: SyncResponse,
    expectedOwnerId: ownerId,
  });
  return { results: res.results, serverTime: res.serverTime };
}
