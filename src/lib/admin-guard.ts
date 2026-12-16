import { NextResponse } from "next/server";
import { getAdminSession, type SessionPayload } from "./session";
import { ROLE_SECTIONS, roleOf, type Section } from "./permissions";
import { kvGet, kvPut } from "./kv-store";
import type { AdminRole } from "./session";

/**
 * In-route authorization for admin-only handlers (defence in depth: the middleware checks too).
 *
 *   const denied = await requireAdmin(req, "marketing");
 *   if (denied) return denied;
 *
 * - 401 without a valid admin session, or when the session was revoked (token version bumped after a
 *   password change, deactivation, role change or removal of the account).
 * - 403 when the role lacks the section. `"super_admin"` requires the Super Admin role.
 * GET requests on catalog / orders / inbox are allowed for every role with the dashboard (same rule as
 * the middleware: the dashboard reads those lists).
 */
type ReqLike = { method?: string; cookies: { get(name: string): { value: string } | undefined } };

const TV = "admin_token_versions";
const tvId = (email: string) => String(email || "").trim().toLowerCase().slice(0, 120);

/** Current token version for an admin account (owner or team member). 0 when never bumped. */
export async function getAdminTokenVersion(email: string): Promise<number> {
  const doc = await kvGet<{ id: string; v: number }>(TV, tvId(email));
  return Number(doc?.v) || 0;
}

/** Revokes every session issued for this account so far. Returns the new version. */
export async function bumpAdminTokenVersion(email: string): Promise<number> {
  const next = (await getAdminTokenVersion(email)) + 1;
  await kvPut(TV, { id: tvId(email), v: next, at: new Date().toISOString() });
  return next;
}

export function roleAllows(role: AdminRole, section: Section | "super_admin", method = "GET"): boolean {
  if (role === "super_admin") return true;
  if (section === "super_admin") return false;
  const sections = ROLE_SECTIONS[role];
  if (sections.includes(section)) return true;
  return method.toUpperCase() === "GET" && ["catalog", "orders", "inbox"].includes(section) && sections.includes("dashboard");
}

/** The verified (signed, unexpired, not revoked) admin session, or null. */
export async function getVerifiedAdmin(req: ReqLike): Promise<SessionPayload | null> {
  const s = getAdminSession(req);
  if (!s) return null;
  try {
    const current = await getAdminTokenVersion(s.email || s.sub);
    if ((Number(s.tv) || 0) !== current) return null;
  } catch (e: any) {
    console.error("admin token version check failed:", e?.message);
    return null; // fail closed
  }
  return s;
}

export async function requireAdmin(req: ReqLike, section?: Section | "super_admin"): Promise<NextResponse | null> {
  const s = await getVerifiedAdmin(req);
  if (!s) return NextResponse.json({ success: false, error: "Unauthorized. Please sign in as admin." }, { status: 401 });
  if (section && !roleAllows(roleOf(s.adminRole), section, req.method || "GET")) {
    return NextResponse.json(
      { success: false, error: "Your role does not have access to this section. Ask the Super Admin." },
      { status: 403 }
    );
  }
  return null;
}
