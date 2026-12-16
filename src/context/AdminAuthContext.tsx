"use client";
import React, { createContext, useContext, useState, useEffect } from "react";
import { useRouter } from "next/navigation";

interface AdminUser { email: string; name: string; role?: string; roleLabel?: string; sections?: string[]; }
interface AdminAuthContextType {
  user: AdminUser | null;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  updateAdminUser: (email: string) => void;
  loading: boolean;
}

const AdminAuthContext = createContext<AdminAuthContextType | null>(null);

/**
 * The real admin session is an httpOnly cookie set by /api/admin/login and checked on the server.
 * This context only mirrors it for the UI (name/email in the sidebar).
 */
export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/auth")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.success) setUser({ email: data.email, name: data.name || "Admin", role: data.role, roleLabel: data.roleLabel, sections: data.sections });
        else setUser(null);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.user) {
        // Pull role + allowed sections for the sidebar
        const me = await fetch("/api/admin/auth").then((r) => (r.ok ? r.json() : null)).catch(() => null);
        setUser(me?.success ? { email: me.email, name: me.name, role: me.role, roleLabel: me.roleLabel, sections: me.sections } : data.user);
        return true;
      }
      return false;
    } catch (err) {
      console.error("Admin login error:", err);
      return false;
    }
  };

  const updateAdminUser = (email: string) => {
    setUser({ email: email.trim(), name: "Admin" });
  };

  const logout = () => {
    setUser(null);
    fetch("/api/admin/logout", { method: "POST" }).finally(() => {
      router.push("/admin/login");
    });
  };

  return (
    <AdminAuthContext.Provider value={{ user, login, logout, updateAdminUser, loading }}>
      {children}
    </AdminAuthContext.Provider>
  );
};

export const useAdminAuth = () => {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error("useAdminAuth must be inside AdminAuthProvider");
  return ctx;
};
