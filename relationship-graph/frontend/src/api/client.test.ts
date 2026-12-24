import axios, { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient, SLOW_REQUEST_EVENT, tokenStorage } from "@/api/client";

/** Collects every slow/not-slow announcement the client makes. */
function recordSlowEvents(): boolean[] {
  const events: boolean[] = [];
  window.addEventListener(SLOW_REQUEST_EVENT, (event) => {
    events.push((event as CustomEvent<boolean>).detail);
  });
  return events;
}

/** An adapter whose responses are resolved by hand, to hold requests open. */
function pendingAdapter() {
  const resolvers: ((value: unknown) => void)[] = [];
  const adapter: AxiosAdapter = (config) =>
    new Promise((resolve) => {
      resolvers.push(() =>
        resolve({ data: {}, status: 200, statusText: "OK", headers: {}, config }),
      );
    });
  return { adapter, resolveAll: () => resolvers.forEach((resolve) => resolve(undefined)) };
}

describe("apiClient slow-request tracking", () => {
  const originalAdapter = apiClient.defaults.adapter;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    apiClient.defaults.adapter = originalAdapter;
  });

  it("says nothing about requests that finish quickly", async () => {
    const events = recordSlowEvents();
    const { adapter, resolveAll } = pendingAdapter();
    apiClient.defaults.adapter = adapter;

    const request = apiClient.get("/quick");
    await vi.advanceTimersByTimeAsync(500);
    resolveAll();
    await request;

    expect(events).toEqual([false]);
  });

  it("announces a request still running after the slow threshold", async () => {
    const events = recordSlowEvents();
    const { adapter, resolveAll } = pendingAdapter();
    apiClient.defaults.adapter = adapter;

    const request = apiClient.get("/cold-start");
    await vi.advanceTimersByTimeAsync(3500);
    expect(events).toEqual([true]);

    resolveAll();
    await request;
    expect(events).toEqual([true, false]);
  });

  it("keeps the announcement up until the last request settles", async () => {
    const events = recordSlowEvents();
    const { adapter, resolveAll } = pendingAdapter();
    apiClient.defaults.adapter = adapter;

    const first = apiClient.get("/one");
    const second = apiClient.get("/two");
    await vi.advanceTimersByTimeAsync(3500);
    expect(events).toEqual([true]);

    resolveAll();
    await Promise.all([first, second]);

    // One "done" only, fired when the count reached zero - not one per request.
    expect(events).toEqual([true, false]);
  });
});

describe("apiClient staying signed in", () => {
  const originalAdapter = apiClient.defaults.adapter;
  const originalAxiosAdapter = axios.defaults.adapter;
  const onLogout = vi.fn();

  const ok = (config: InternalAxiosRequestConfig, data: unknown) => ({
    data,
    status: 200,
    statusText: "OK",
    headers: {},
    config,
  });
  const fail = (config: InternalAxiosRequestConfig, status?: number) =>
    new AxiosError("failed", undefined, config, null, status ? { ...ok(config, {}), status } : undefined);

  /** The server knows only "new" as a valid access token; `refresh` answers POST /auth/refresh. */
  function serverWith(refresh: AxiosAdapter) {
    const seen: string[] = [];
    apiClient.defaults.adapter = async (config) => {
      seen.push(config.url ?? "");
      if (config.headers.Authorization !== "Bearer new") throw fail(config, 401);
      return ok(config, { username: "boss" });
    };
    axios.defaults.adapter = vi.fn(refresh);
    return seen;
  }

  beforeEach(() => {
    onLogout.mockClear();
    tokenStorage.setTokens({ access_token: "expired", refresh_token: "refresh" });
    window.addEventListener("auth:logout", onLogout);
  });

  afterEach(() => {
    window.removeEventListener("auth:logout", onLogout);
    tokenStorage.clear();
    apiClient.defaults.adapter = originalAdapter;
    axios.defaults.adapter = originalAxiosAdapter;
  });

  it("renews an expired token when the page loads and asks who is signed in", async () => {
    serverWith(async (config) => ok(config, { access_token: "new" }));

    await expect(apiClient.get("/auth/me")).resolves.toMatchObject({ data: { username: "boss" } });
    expect(tokenStorage.getAccessToken()).toBe("new");
    expect(onLogout).not.toHaveBeenCalled();
  });

  it("signs out when the server refuses to renew", async () => {
    serverWith(async (config) => Promise.reject(fail(config, 401)));

    await expect(apiClient.get("/auth/me")).rejects.toThrow();
    expect(tokenStorage.getRefreshToken()).toBeNull();
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it.each([undefined, 502])("stays signed in when renewing hits a server problem (%s)", async (status) => {
    serverWith(async (config) => Promise.reject(fail(config, status)));

    await expect(apiClient.get("/people")).rejects.toThrow();
    expect(tokenStorage.getRefreshToken()).toBe("refresh");
    expect(onLogout).not.toHaveBeenCalled();
  });

  it.each([
    ["granted", 200],
    ["refused", 401],
  ])("ignores a renewal %s after someone else has signed in", async (_, status) => {
    serverWith(async (config) => {
      tokenStorage.setTokens({ access_token: "theirs", refresh_token: "their refresh" });
      if (status !== 200) throw fail(config, status);
      return ok(config, { access_token: "new" });
    });

    await expect(apiClient.get("/people")).rejects.toThrow();
    expect(tokenStorage.getAccessToken()).toBe("theirs");
    expect(onLogout).not.toHaveBeenCalled();
  });

  it("does not try to renew after a wrong password", async () => {
    const seen = serverWith(async (config) => ok(config, { access_token: "new" }));

    await expect(apiClient.post("/auth/login", {})).rejects.toThrow();
    expect(seen).toEqual(["/auth/login"]);
    expect(axios.defaults.adapter).not.toHaveBeenCalled();
  });
});
