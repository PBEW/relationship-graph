import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import * as authApi from "@/api/auth";
import { isServerTrouble, tokenStorage } from "@/api/client";
import type { UserRole } from "@/types";

interface AuthContextValue {
  isAuthenticated: boolean;
  isLoading: boolean;
  username: string | null;
  role: UserRole | null;
  isSuperAdmin: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

/** How soon to ask again who is signed in when the server didn't answer. */
const RETRY_MS = 5000;

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(() => !!tokenStorage.getAccessToken());
  const [username, setUsername] = useState<string | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [isLoading, setIsLoading] = useState(isAuthenticated);

  useEffect(() => {
    if (!isAuthenticated) {
      setIsLoading(false);
      return;
    }
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const loadUser = async () => {
      try {
        const user = await authApi.me();
        if (cancelled) return;
        setUsername(user.username);
        setRole(user.role);
      } catch (err) {
        if (cancelled) return;
        if (isServerTrouble(err)) {
          retryTimer = setTimeout(() => void loadUser(), RETRY_MS);
        } else {
          tokenStorage.clear();
          setIsAuthenticated(false);
        }
      }
      setIsLoading(false);
    };
    void loadUser();
    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
    };
  }, [isAuthenticated]);

  useEffect(() => {
    const handleForcedLogout = () => {
      setIsAuthenticated(false);
      setUsername(null);
      setRole(null);
    };
    window.addEventListener("auth:logout", handleForcedLogout);
    return () => window.removeEventListener("auth:logout", handleForcedLogout);
  }, []);

  const login = useCallback(async (user: string, password: string) => {
    const tokens = await authApi.login(user, password);
    tokenStorage.setTokens(tokens);
    setUsername(user);
    setIsAuthenticated(true);
  }, []);

  const logout = useCallback(async () => {
    const accessToken = tokenStorage.getAccessToken();
    // Signed out here first: the server can take a minute to wake up, and the
    // tab may be closed before it answers.
    tokenStorage.clear();
    setUsername(null);
    setRole(null);
    setIsAuthenticated(false);
    try {
      if (accessToken) await authApi.logout(accessToken);
    } catch {
      // The token may already be expired, which ends the session just as well.
    }
  }, []);

  const isSuperAdmin = role === "super_admin";

  const value = useMemo(
    () => ({ isAuthenticated, isLoading, username, role, isSuperAdmin, login, logout }),
    [isAuthenticated, isLoading, username, role, isSuperAdmin, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
