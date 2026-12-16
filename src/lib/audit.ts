import { kvDelete, kvList, kvPut, newId } from "./kv-store";
import { getAdminSession } from "./session";
import { roleOf } from "./permissions";

/** Who did what, when — shown in Admin → Audit Log. */
export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  role: string;
  action: string;
  detail?: string;
}

const C = "audit_log";
const MAX = 3000;

type ReqLike = { cookies: { get(name: string): { value: string } | undefined } };

export function actorFrom(req: ReqLike): { actor: string; role: string } {
  const s = getAdminSession(req);
  return { actor: s?.email || s?.sub || "system", role: s ? roleOf(s.adminRole) : "system" };
}

export async function logAudit(who: ReqLike | { actor: string; role: string }, action: string, detail?: string): Promise<void> {
  try {
    const a = "cookies" in who ? actorFrom(who) : who;
    await kvPut(C, { id: newId("au_"), at: new Date().toISOString(), actor: a.actor, role: a.role, action, detail: detail?.slice(0, 300) });
    if (Math.random() < 0.02) {
      const all = await kvList<AuditEntry>(C);
      if (all.length > MAX) {
        const old = all.sort((x, y) => x.at.localeCompare(y.at)).slice(0, all.length - MAX);
        for (const o of old) await kvDelete(C, o.id);
      }
    }
  } catch (e: any) {
    console.warn("audit log failed:", e?.message);
  }
}

/** Which part of the admin an action belongs to (older entries have no module saved, so it is worked out from the text). */
export function moduleOf(action: string, role?: string): string {
  const a = action.toLowerCase();
  if (/signed in|owner email|owner password|team member|password/.test(a)) return "Sign-ins & Security";
  if (/blog/.test(a)) return "Blog CMS";
  if (/petal/.test(a)) return "Zuhi Petals";
  if (/popup|announcement/.test(a)) return "Popups & Bar";
  if (/whatsapp|template|automation|broadcast|queue|meta|push|opted|re-subscribed|occasion|ai replies|worker/.test(a)) return "WhatsApp & Automations";
  if (/order/.test(a)) return "Orders";
  if (/product|categor|combo|banner|spotlight|everyday|coupon|setting/.test(a)) return "Catalog";
  if (role === "customer") return "WhatsApp & Automations";
  return "System";
}

const ROLE_NAME: Record<string, string> = { super_admin: "Super Admin", manager: "Manager", staff: "Staff", customer: "Customer", system: "System" };

/** A plain-English sentence for the "Details & changes" column (works for older entries that saved no detail). */
export function describeAudit(e: { actor: string; role: string; action: string; detail?: string }): string {
  const who = `${e.actor} (${ROLE_NAME[e.role] || e.role})`;
  const d = (e.detail || "").trim();
  const a = e.action.trim();
  const al = a.toLowerCase();

  if (al === "signed in") return d || `${who} signed in to the admin panel.`;
  if (al.startsWith("changed owner")) return `${who} changed the owner login${al.includes("password") ? " email and password" : " email"}.`;
  if (al === "updated order") {
    const m = d.match(/^(.+?)\s*→\s*(.+)$/);
    return m ? `Order ${m[1]} was moved to "${m[2]}".` : `An order was updated${d ? `: ${d}` : ""}.`;
  }
  if (al === "updated product") return d ? `Product "${d}" was updated.` : "A product was updated.";
  if (/^blog post (published|scheduled)$/.test(al)) return `Blog post "${d}" was ${al.split(" ").pop()}.`;
  if (al === "saved blog draft") return `Blog draft "${d}" was saved.`;
  if (al === "deleted blog post") return "A blog post was deleted.";
  if (al === "saved popup") return `Popup ${d} was saved.`;
  if (al === "deleted popup") return "A popup was deleted.";
  if (al === "saved announcement") return `Announcement bar message "${d}" was saved.`;
  if (al === "deleted announcement") return "An announcement bar message was deleted.";
  if (al === "added team member" || al === "updated team member") return `Team login ${d}.`;
  if (al === "cleared audit log") return `The audit log was cleared (${d || "all entries"}).`;
  return d ? `${a}: ${d}` : `${who}: ${a}.`;
}

export async function listAudit(limit = 200): Promise<AuditEntry[]> {
  return (await kvList<AuditEntry>(C)).sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

/** Deletes every entry. Returns how many were removed (the caller records that the log was cleared). */
export async function clearAudit(): Promise<number> {
  const all = await kvList<AuditEntry>(C);
  for (let i = 0; i < all.length; i += 40) {
    await Promise.all(all.slice(i, i + 40).map((e) => kvDelete(C, e.id)));
  }
  return all.length;
}
