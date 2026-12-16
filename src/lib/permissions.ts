import type { AdminRole } from "./session";

/**
 * Role-based access for the Super Admin panel.
 * Kept as static code (no DB read) so the middleware can check every request instantly.
 */
export type Section = "dashboard" | "catalog" | "orders" | "inbox" | "marketing" | "blog" | "settings" | "team";

/** Sentinel for a session whose role is present but not recognised: it gets no access at all. */
export const NO_ACCESS_ROLE = "none" as AdminRole;

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: "Super Admin",
  manager: "Manager",
  staff: "Staff",
  [NO_ACCESS_ROLE]: "No access",
};

export const ROLE_SECTIONS: Record<AdminRole, Section[]> = {
  super_admin: ["dashboard", "catalog", "orders", "inbox", "marketing", "blog", "settings", "team"],
  manager: ["dashboard", "catalog", "orders", "inbox", "marketing", "blog"],
  staff: ["dashboard", "catalog", "orders", "inbox", "blog"],
  [NO_ACCESS_ROLE]: [],
};

export const SECTION_LABELS: Record<Section, string> = {
  dashboard: "Dashboard",
  catalog: "Products, categories, banners",
  orders: "Orders & customers",
  inbox: "Inquiries & reviews",
  marketing: "WhatsApp, automations, broadcasts, popups, announcement bar, subscribers, coupons",
  blog: "Blog",
  settings: "Store settings & admin password",
  team: "Audit log",
};

const PAGE_RULES: [string, Section][] = [
  ["/admin/dashboard", "dashboard"],
  ["/admin/products", "catalog"],
  ["/admin/categories", "catalog"],
  ["/admin/banners", "catalog"],
  ["/admin/orders", "orders"],
  ["/admin/customers", "orders"],
  ["/admin/messages", "inbox"],
  ["/admin/reviews", "inbox"],
  ["/admin/coupons", "marketing"],
  ["/admin/subscribers", "marketing"],
  ["/admin/whatsapp", "marketing"],
  ["/admin/automations", "marketing"],
  ["/admin/popups", "marketing"],
  ["/admin/blog", "blog"],
  ["/admin/settings", "settings"],
  ["/admin/team", "team"],
  ["/admin/audit", "team"],
];

const API_RULES: [string, Section][] = [
  ["/api/admin/whatsapp", "marketing"],
  ["/api/admin/automations", "marketing"],
  ["/api/admin/popups", "marketing"],
  ["/api/admin/announcements", "marketing"],
  ["/api/admin/broadcasts", "marketing"],
  ["/api/admin/ai", "blog"], // AI writer is used by marketing and blog; both roles that have either may use it
  ["/api/admin/ai-image", "catalog"], // AI product image helper (product editor)
  ["/api/notify-me", "marketing"], // back-in-stock list (GET/DELETE) and manual "fire"; public POST sign-up bypasses this
  ["/api/admin/blog", "blog"],
  ["/api/admin/team", "team"],
  ["/api/admin/audit", "team"],
  ["/api/products", "catalog"],
  ["/api/categories", "catalog"],
  ["/api/site-images", "catalog"],
  ["/api/upload", "catalog"],
  ["/api/orders", "orders"],
  ["/api/customers", "orders"],
  ["/api/contact", "inbox"],
  ["/api/reviews", "inbox"],
  ["/api/checkout-feedback", "inbox"],
  ["/api/subscribers", "marketing"],
  ["/api/coupons", "marketing"],
  ["/api/settings", "settings"],
  ["/api/admin/auth", "settings"],
  ["/api/test-db", "settings"],
];

const ALWAYS_ALLOWED_API = ["/api/admin/logout", "/api/admin/me"];

function match(rules: [string, Section][], pathname: string): Section | null {
  for (const [prefix, section] of rules) {
    if (pathname === prefix || pathname.startsWith(prefix + "/")) return section;
  }
  return null;
}

/**
 * Fails closed: a role that is present but not one of the known roles (typo, future role, tampered value)
 * gets NO access. Only a token with no role at all (issued before roles existed) is treated as the owner;
 * every token created today carries an explicit role.
 */
export function roleOf(role?: string | null): AdminRole {
  if (role === undefined || role === null || role === "") return "super_admin";
  return role === "super_admin" || role === "manager" || role === "staff" ? role : NO_ACCESS_ROLE;
}

export function canAccessPage(role: AdminRole, pathname: string): boolean {
  if (role === "super_admin") return true;
  if (pathname === "/admin" || pathname === "/admin/") return true;
  const s = match(PAGE_RULES, pathname);
  return !!s && ROLE_SECTIONS[role].includes(s);
}

export function canAccessApi(role: AdminRole, pathname: string, method: string): boolean {
  if (role === "super_admin") return true;
  if (ALWAYS_ALLOWED_API.some((p) => pathname === p || pathname.startsWith(p + "/"))) return true;
  // Reading your own session is fine for everyone
  if (pathname.startsWith("/api/admin/auth") && method === "GET") return true;
  const s = match(API_RULES, pathname);
  if (!s) return false;
  if (pathname === "/api/admin/ai" || pathname.startsWith("/api/admin/ai/")) {
    return ROLE_SECTIONS[role].includes("blog") || ROLE_SECTIONS[role].includes("marketing");
  }
  // The dashboard reads catalog/orders/inbox lists; GET is allowed when the role has the dashboard
  if (method === "GET" && ["catalog", "orders", "inbox"].includes(s) && ROLE_SECTIONS[role].includes("dashboard")) return true;
  return ROLE_SECTIONS[role].includes(s);
}
