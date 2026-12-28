import { kvDelete, kvGet, kvList, kvPut, newId } from "./kv-store";
import { hashPassword, verifyPassword } from "./password";
import type { AdminRole } from "./session";
import { passwordProblem } from "./validation";

/** An error whose message is safe to show to the admin (anything else is a server fault and stays generic). */
export class TeamError extends Error {}

/**
 * Team members who can sign in to the admin panel besides the owner (Super Admin from Settings).
 * Roles decide which sections they can open (see permissions.ts).
 */
export interface TeamMember {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  passwordHash: string;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}
export type PublicMember = Omit<TeamMember, "passwordHash">;

const C = "admin_team";
const strip = ({ passwordHash, ...m }: TeamMember): PublicMember => m;

export async function listTeam(): Promise<PublicMember[]> {
  return (await kvList<TeamMember>(C)).map(strip).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function findByEmail(email: string): Promise<TeamMember | null> {
  const e = email.trim().toLowerCase();
  return (await kvList<TeamMember>(C)).find((m) => m.email === e) || null;
}

export async function createMember(input: { email: string; name: string; role: AdminRole; password: string }): Promise<PublicMember> {
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new TeamError("Enter a valid email address.");
  const pwProblem = passwordProblem(input.password, 8);
  if (pwProblem) throw new TeamError(pwProblem);
  if (!["super_admin", "manager", "staff"].includes(input.role)) throw new TeamError("Choose a role.");
  const { getOwnerEmail } = await import("./admin-auth-store");
  if (email === (await getOwnerEmail()).trim().toLowerCase()) throw new TeamError("That email is the store owner's login. Use a different email for a team member.");
  if (await findByEmail(email)) throw new TeamError("A team member with this email already exists.");
  const m: TeamMember = {
    id: newId("tm_"),
    email,
    name: (typeof input.name === "string" && input.name.trim() ? input.name : email.split("@")[0]).trim().slice(0, 60),
    role: input.role,
    passwordHash: hashPassword(input.password),
    active: true,
    createdAt: new Date().toISOString(),
  };
  await kvPut(C, m);
  return strip(m);
}

/**
 * Signs a member out everywhere. Token versions are shared per email, so a (legacy) member whose email equals the
 * owner's must never bump it: that would end the OWNER's session too.
 */
async function revokeSessionsOf(email: string): Promise<void> {
  const { getOwnerEmail } = await import("./admin-auth-store");
  if (email.trim().toLowerCase() === (await getOwnerEmail()).trim().toLowerCase()) return;
  const { bumpAdminTokenVersion } = await import("./admin-guard");
  await bumpAdminTokenVersion(email);
}

export async function updateMember(
  id: string,
  updates: { name?: string; role?: AdminRole; active?: boolean; password?: string }
): Promise<PublicMember | null> {
  const m = await kvGet<TeamMember>(C, id);
  if (!m) return null;
  const before = { role: m.role, active: m.active, hash: m.passwordHash };
  if (typeof updates.name === "string") m.name = updates.name.trim().slice(0, 60) || m.name;
  if (updates.role && ["super_admin", "manager", "staff"].includes(updates.role)) m.role = updates.role;
  if (typeof updates.active === "boolean") m.active = updates.active;
  if (updates.password) {
    const pwProblem = passwordProblem(updates.password, 8);
    if (pwProblem) throw new TeamError(pwProblem);
    m.passwordHash = hashPassword(updates.password);
  }
  await kvPut(C, m);
  // Password change, deactivation or role change revokes every session this member already has.
  if (before.role !== m.role || before.active !== m.active || before.hash !== m.passwordHash) await revokeSessionsOf(m.email);
  return strip(m);
}

export async function deleteMember(id: string): Promise<boolean> {
  const m = await kvGet<TeamMember>(C, id);
  const ok = await kvDelete(C, id);
  if (m?.email) await revokeSessionsOf(m.email);
  return ok;
}

/** Returns the member when the email/password match an active account. */
export async function verifyMemberLogin(email: string, password: string): Promise<PublicMember | null> {
  const m = await findByEmail(email);
  if (!m || !m.active || !verifyPassword(password, m.passwordHash)) return null;
  m.lastLoginAt = new Date().toISOString();
  await kvPut(C, m);
  return strip(m);
}
