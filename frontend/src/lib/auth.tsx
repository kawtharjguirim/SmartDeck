"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, ApiError, getToken, setToken } from "./api";
import type { User } from "./types";

interface AuthCtx {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string, remember: boolean) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  googleLogin: (name: string, email: string) => Promise<void>;
  exchangeGoogleTicket: (ticket: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
}

interface AuthPayload {
  token: string;
  user: User;
}

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    api<User>("/me")
      .then(setUser)
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 401) setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const start = useCallback((payload: AuthPayload, remember: boolean) => {
    setToken(payload.token, remember);
    setUser(payload.user);
  }, []);

  const login = useCallback(
    async (email: string, password: string, remember: boolean) => {
      start(await api<AuthPayload>("/auth/login", { method: "POST", json: { email, password, remember } }), remember);
    },
    [start],
  );

  const signup = useCallback(
    async (name: string, email: string, password: string) => {
      start(await api<AuthPayload>("/auth/signup", { method: "POST", json: { name, email, password } }), true);
    },
    [start],
  );

  const googleLogin = useCallback(
    async (name: string, email: string) => {
      start(await api<AuthPayload>("/auth/google", { method: "POST", json: { name, email } }), true);
    },
    [start],
  );

  /** Retour de la connexion Google réelle : le ticket à usage unique est échangé contre la session. */
  const exchangeGoogleTicket = useCallback(
    async (ticket: string) => {
      start(await api<AuthPayload>("/auth/google/exchange", { method: "POST", json: { ticket } }), true);
    },
    [start],
  );

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      setToken(null);
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, signup, googleLogin, exchangeGoogleTicket, logout, setUser }),
    [user, loading, login, signup, googleLogin, exchangeGoogleTicket, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthCtx {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
