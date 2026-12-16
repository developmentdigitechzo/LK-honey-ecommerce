import { kvDelete, kvGet, kvList, kvPut, newId } from "./kv-store";
import { hashPassword, verifyPassword } from "./password";
import type { AdminRole } from "./session";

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

async function findByEmail(email: string): Promise<TeamMember | null> {
  const e = email.trim().toLowerCase();
  return (await kvList<TeamMember>(C)).find((m) => m.email === e) || null;
}

export async function createMember(input: { email: string; name: string; role: AdminRole; password: string }): Promise<PublicMember> {
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
  if (!input.password || input.password.length < 8) throw new Error("Password must be at least 8 characters.");
  if (!["super_admin", "manager", "staff"].includes(input.role)) throw new Error("Choose a role.");
  if (await findByEmail(email)) throw new Error("A team member with this email already exists.");
  const m: TeamMember = {
    id: newId("tm_"),
    email,
    name: (input.name || email.split("@")[0]).trim().slice(0, 60),
    role: input.role,
    passwordHash: hashPassword(input.password),
    active: true,
    createdAt: new Date().toISOString(),
  };
  await kvPut(C, m);
  return strip(m);
}

export async function updateMember(
  id: string,
  updates: { name?: string; role?: AdminRole; active?: boolean; password?: string }
): Promise<PublicMember | null> {
  const m = await kvGet<TeamMember>(C, id);
  if (!m) return null;
  const before = { role: m.role, active: m.active, hash: m.passwordHash };
  if (updates.name !== undefined) m.name = updates.name.trim().slice(0, 60) || m.name;
  if (updates.role && ["super_admin", "manager", "staff"].includes(updates.role)) m.role = updates.role;
  if (typeof updates.active === "boolean") m.active = updates.active;
  if (updates.password) {
    if (updates.password.length < 8) throw new Error("Password must be at least 8 characters.");
    m.passwordHash = hashPassword(updates.password);
  }
  await kvPut(C, m);
  // Password change, deactivation or role change revokes every session this member already has.
  if (before.role !== m.role || before.active !== m.active || before.hash !== m.passwordHash) {
    const { bumpAdminTokenVersion } = await import("./admin-guard");
    await bumpAdminTokenVersion(m.email);
  }
  return strip(m);
}

export async function deleteMember(id: string): Promise<boolean> {
  const m = await kvGet<TeamMember>(C, id);
  const ok = await kvDelete(C, id);
  if (m?.email) {
    const { bumpAdminTokenVersion } = await import("./admin-guard");
    await bumpAdminTokenVersion(m.email);
  }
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
