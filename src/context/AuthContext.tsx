"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { api } from "@/utils/api";
import { clearAllClientCache } from "@/utils/clientCache";

export interface AdminUser {
  _id: string;
  fullName: string;
  email?: string;
  phone?: string;
  role: "admin" | "user";
  status: string;
  avatar?: { url?: string };
}

interface AuthContextValue {
  user: AdminUser | null;
  loading: boolean;
  login: (payload: {
    identifier: string;
    password: string;
    rememberMe: boolean;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateUserState: (nextUser: AdminUser) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // Unregister any stale service workers (e.g. firebase-messaging-sw.js from prior apps)
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => {
          regs.forEach((r) => r.unregister().catch(() => {}));
        })
        .catch(() => {});
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get("/user/me");
      const profile = res.data?.data?.user ?? res.data?.data;
      if (profile && profile.role === "admin") {
        setUser(profile);
        localStorage.setItem("ibadahAdminUser", JSON.stringify(profile));
      } else {
        setUser(null);
        localStorage.removeItem("ibadahAdminUser");
      }
    } catch (err) {
      // Only log out when token is actually rejected (401/403), keep session on transient 502/network errors
      if (
        axios.isAxiosError(err) &&
        (err.response?.status === 401 || err.response?.status === 403)
      ) {
        setUser(null);
        localStorage.removeItem("ibadahAdminUser");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cached = localStorage.getItem("ibadahAdminUser");
    if (cached) {
      try {
        const parsed = JSON.parse(cached) as AdminUser;
        if (parsed?.role === "admin") {
          setUser(parsed);
          setLoading(false); // Instant render; verify in background
          refreshUser();
          return;
        }
      } catch {
        localStorage.removeItem("ibadahAdminUser");
      }
    }
    // No cached session: stop blocking UI immediately if on / or /login
    if (
      typeof window !== "undefined" &&
      (window.location.pathname === "/" ||
        window.location.pathname.startsWith("/login") ||
        window.location.pathname.startsWith("/forgot"))
    ) {
      setLoading(false);
      return;
    }
    refreshUser();
  }, [refreshUser]);

  const login = async (payload: {
    identifier: string;
    password: string;
    rememberMe: boolean;
  }) => {
    const res = await api.post("/auth/login", payload);
    const loggedInUser = res.data?.data?.user as AdminUser | undefined;
    if (!loggedInUser || loggedInUser.role !== "admin") {
      throw new Error("Only admin accounts can access this dashboard.");
    }
    setUser(loggedInUser);
    localStorage.setItem("ibadahAdminUser", JSON.stringify(loggedInUser));
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Ignore network errors on logout
    } finally {
      setUser(null);
      localStorage.removeItem("ibadahAdminUser");
      clearAllClientCache();
      router.replace("/login");
    }
  };

  const updateUserState = useCallback((nextUser: AdminUser) => {
    setUser(nextUser);
    localStorage.setItem("ibadahAdminUser", JSON.stringify(nextUser));
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, login, logout, refreshUser, updateUserState }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
