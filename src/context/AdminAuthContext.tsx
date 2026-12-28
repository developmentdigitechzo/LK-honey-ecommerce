"use client";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

export interface AdminUser {
  email: string;
  name: string;
  role?: string;
  roleLabel?: string;
  sections?: string[];
  /** True only for the store owner (not for a team member who has the Super Admin role). */
  isOwner?: boolean;
}

export type AdminLoginResult = { ok: true } | { ok: false; error: string; notConfigured?: boolean };

interface AdminAuthContextType {
  user: AdminUser | null;
  login: (email: string, password: string) => Promise<AdminLoginResult>;
  logout: () => void;
  /** Re-reads the session (after the owner changes their login email). */
  refresh: () => Promise<void>;
  loading: boolean;
}

const AdminAuthContext = createContext<AdminAuthContextType | null>(null);

async function readSession(): Promise<AdminUser | null> {
  try {
    const res = await fetch("/api/admin/auth", { cache: "no-store" });
    if (!res.ok) return null;
    const d = await res.json();
    return d?.success ? { email: d.email, name: d.name || "Admin", role: d.role, roleLabel: d.roleLabel, sections: d.sections, isOwner: !!d.isOwner } : null;
  } catch {
    return null;
  }
}

/**
 * The real admin session is an httpOnly cookie set by /api/admin/login and checked by the middleware and
 * every admin API. This context only mirrors it for the UI (name, role, which menu items to show).
 */
export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname() || "";
  const onLogin = pathname.startsWith("/admin/login");

  useEffect(() => {
    // The login page needs no session lookup (it would only answer 401).
    if (onLogin || user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    readSession().then((u) => {
      if (cancelled) return;
      setUser(u);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
    // only on first load of the panel and when coming back from the login page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onLogin]);

  // The server ends a session (401) after a password, role or active change. Any admin API answering 401
  // while signed in means the session is gone: send the person to the login page with a short note.
  useEffect(() => {
    if (onLogin || !user || typeof window === "undefined") return;
    const original = window.fetch;
    const patched: typeof window.fetch = async (input, init) => {
      const res = await original(input, init);
      if (res.status === 401) {
        const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        const url = new URL(raw, window.location.href);
        const isOwnApi = url.origin === window.location.origin && url.pathname.startsWith("/api/");
        const isAuthCall = url.pathname === "/api/admin/login" || url.pathname === "/api/admin/logout";
        if (isOwnApi && !isAuthCall) {
          setUser(null);
          router.replace("/admin/login?expired=1");
        }
      }
      return res;
    };
    window.fetch = patched;
    return () => {
      if (window.fetch === patched) window.fetch = original;
    };
  }, [onLogin, user, router]);

  const login = useCallback(async (email: string, password: string): Promise<AdminLoginResult> => {
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        const me = await readSession();
        setUser(me || { email: email.trim(), name: data.user?.name || "Admin" });
        return { ok: true };
      }
      if (res.status === 429) return { ok: false, error: data.error || "Too many attempts. Please wait 15 minutes and try again." };
      return { ok: false, error: data.error || "Could not sign in. Please try again.", notConfigured: res.status === 503 };
    } catch {
      return { ok: false, error: "No connection. Check your internet and try again." };
    }
  }, []);

  const refresh = useCallback(async () => {
    setUser(await readSession());
  }, []);

  const logout = useCallback(() => {
    fetch("/api/admin/logout", { method: "POST" })
      .catch(() => {})
      .finally(() => {
        setUser(null);
        router.replace("/admin/login");
      });
  }, [router]);

  return <AdminAuthContext.Provider value={{ user, login, logout, refresh, loading }}>{children}</AdminAuthContext.Provider>;
};

export const useAdminAuth = () => {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error("useAdminAuth must be inside AdminAuthProvider");
  return ctx;
};
