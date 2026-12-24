import { act, fireEvent, render, screen } from "@testing-library/react";
import { AxiosError } from "axios";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import * as authApi from "@/api/auth";
import { tokenStorage } from "@/api/client";
import { AuthProvider, useAuth } from "@/context/AuthContext";

vi.mock("@/api/auth");

function Who() {
  const { isAuthenticated, username, logout } = useAuth();
  return <button onClick={() => void logout()}>{isAuthenticated ? `in:${username}` : "out"}</button>;
}

beforeEach(() => {
  vi.useFakeTimers();
  tokenStorage.setTokens({ access_token: "a", refresh_token: "r" });
});

afterEach(() => {
  vi.useRealTimers();
  tokenStorage.clear();
});

it("keeps someone signed in while the server is unreachable, then asks again", async () => {
  vi.mocked(authApi.me)
    .mockRejectedValueOnce(new AxiosError("Network Error"))
    .mockResolvedValue({ id: "1", username: "boss", role: "member" });
  render(<Who />, { wrapper: AuthProvider });

  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(screen.getByText("in:null")).toBeInTheDocument();
  expect(tokenStorage.getRefreshToken()).toBe("r");

  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(screen.getByText("in:boss")).toBeInTheDocument();
});

it("signs out at once, without waiting for the server", async () => {
  vi.mocked(authApi.me).mockResolvedValue({ id: "1", username: "boss", role: "member" });
  vi.mocked(authApi.logout).mockReturnValue(new Promise(() => {}));
  render(<Who />, { wrapper: AuthProvider });
  await act(() => vi.advanceTimersByTimeAsync(0));

  fireEvent.click(screen.getByText("in:boss"));

  expect(screen.getByText("out")).toBeInTheDocument();
  expect(tokenStorage.getRefreshToken()).toBeNull();
  expect(authApi.logout).toHaveBeenCalledWith("a");
});
