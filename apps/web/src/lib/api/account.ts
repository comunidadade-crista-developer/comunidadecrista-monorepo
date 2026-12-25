import {
  ChangePasswordResponse,
  ChangeUsernameResponse,
  type ChangePasswordRequest,
  type ChangeUsernameRequest,
} from "@comunidade/shared";
import { apiRequest } from "./client";

export function changeUsername(ownerId: string, body: ChangeUsernameRequest) {
  return apiRequest("/users/me/username", {
    method: "PATCH",
    body,
    schema: ChangeUsernameResponse,
    expectedOwnerId: ownerId,
    cache: "no-store",
  });
}

export function changePassword(ownerId: string, body: ChangePasswordRequest) {
  return apiRequest("/users/me/password", {
    method: "PATCH",
    body,
    schema: ChangePasswordResponse,
    expectedOwnerId: ownerId,
    cache: "no-store",
  });
}
