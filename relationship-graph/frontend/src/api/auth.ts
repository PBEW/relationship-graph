import axios from "axios";

import { apiClient } from "@/api/client";
import type { AuthTokens, UserRole } from "@/types";

export async function login(username: string, password: string): Promise<AuthTokens> {
  const { data } = await apiClient.post<AuthTokens>("/auth/login", { username, password });
  return data;
}

/**
 * Ends the session that `accessToken` belongs to. Sent without apiClient, whose
 * handling of a 401 could sign out whoever has signed in since.
 */
export async function logout(accessToken: string): Promise<void> {
  await axios.post(
    `${apiClient.defaults.baseURL}/auth/logout`,
    {},
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
}

export async function me(): Promise<{ id: string; username: string; role: UserRole }> {
  const { data } = await apiClient.get<{ id: string; username: string; role: UserRole }>(
    "/auth/me",
  );
  return data;
}
