import {
  LoginResponse,
  MeResponse,
  RecoverResetResponse,
  RecoverVerifyResponse,
  RefreshResponse,
  RegisterResponse,
} from "@comunidade/shared";
import type {
  LoginRequest,
  LogoutRequest,
  RecoverResetRequest,
  RecoverVerifyRequest,
  RegisterRequest,
} from "@comunidade/shared";
import type { z } from "zod";
import { apiRequest, ApiError } from "./client";

export async function register(
  payload: RegisterRequest,
): Promise<z.infer<typeof RegisterResponse>> {
  return apiRequest("/auth/register", {
    method: "POST",
    body: payload,
    schema: RegisterResponse,
    skipAuth: true,
  });
}

export async function login(
  username: string,
  password: string,
): Promise<z.infer<typeof LoginResponse>> {
  return apiRequest("/auth/login", {
    method: "POST",
    body: { username, password } satisfies LoginRequest,
    schema: LoginResponse,
    skipAuth: true,
  });
}

export async function logout(refreshToken: string): Promise<void> {
  await apiRequest("/auth/logout", {
    method: "POST",
    body: { refreshToken } satisfies LogoutRequest,
    skipAuth: true,
    keepalive: true,
  });
}

export async function me(): Promise<z.infer<typeof MeResponse>> {
  return apiRequest("/auth/me", { schema: MeResponse });
}

export async function recoverVerify(
  payload: RecoverVerifyRequest,
): Promise<z.infer<typeof RecoverVerifyResponse>> {
  return apiRequest("/auth/recover/verify", {
    method: "POST",
    body: payload,
    schema: RecoverVerifyResponse,
    skipAuth: true,
  });
}

export async function recoverReset(
  payload: RecoverResetRequest,
): Promise<z.infer<typeof RecoverResetResponse>> {
  return apiRequest("/auth/recover/reset", {
    method: "POST",
    body: payload,
    schema: RecoverResetResponse,
    skipAuth: true,
  });
}

export async function refreshAccessToken(refreshToken: string): Promise<{
  accessToken: string;
  refreshToken: string;
}> {
  const API_URL = import.meta.env.VITE_API_URL ?? "";
  const signal = AbortSignal.timeout(60_000);
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      signal,
    });
    if (!res.ok) throw new ApiError(res.status, "refresh_failed");
    return RefreshResponse.parse(await res.json());
  } catch (err) {
    // Preservar credenciais perante timeout, tal como perante falha de rede.
    if (signal.aborted)
      throw new TypeError("Tempo limite de renovação da sessão.");
    throw err;
  }
}
