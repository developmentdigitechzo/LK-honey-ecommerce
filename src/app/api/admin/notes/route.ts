import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { addNote, deleteNote, getNotes, notesKey, setTags, type NoteKind, type NotesScope } from "@/lib/admin-notes";
import { kvList } from "@/lib/kv-store";
import type { NotesDoc } from "@/lib/admin-notes";
import { actorFrom, logAudit } from "@/lib/audit";
import { readJsonObject, serverError } from "@/lib/http";

export const dynamic = "force-dynamic";

const scopeOf = (v: unknown): NotesScope | null => (v === "order" || v === "customer" ? v : null);

/**
 * Staff notes and tags for orders and customers.
 *   GET  ?scope=customer            -> tags + note counts for every customer (list view)
 *   GET  ?scope=order&key=LK-123    -> notes of one order
 *   POST { scope, key, action: "add_note" | "delete_note" | "set_tags", ... }
 */
export async function GET(req: NextRequest) {
  const scope = scopeOf(req.nextUrl.searchParams.get("scope"));
  const denied = await requireAdmin(req, "orders");
  if (denied) return denied;
  if (!scope) return NextResponse.json({ success: false, error: "Unknown scope" }, { status: 400 });
  try {
    const key = req.nextUrl.searchParams.get("key");
    if (key) {
      const doc = await getNotes(scope, key);
      return NextResponse.json({ success: true, notes: doc?.notes || [], tags: doc?.tags || [] });
    }
    const all = (await kvList<NotesDoc>("admin_notes")).filter((d) => d.id.startsWith(`${scope}:`));
    const summary: Record<string, { tags: string[]; notes: number }> = {};
    for (const d of all) summary[d.id.slice(scope.length + 1)] = { tags: d.tags || [], notes: (d.notes || []).length };
    return NextResponse.json({ success: true, summary });
  } catch (e) {
    return serverError("admin notes GET", e, "Could not load notes.");
  }
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req, "orders");
  if (denied) return denied;
  const parsed = await readJsonObject(req);
  if (!parsed.ok) return parsed.res;
  const b = parsed.body;
  const scope = scopeOf(b.scope);
  if (!scope || !notesKey(scope, String(b.key || ""))) return NextResponse.json({ success: false, error: "Invalid request." }, { status: 400 });
  const who = actorFrom(req).actor;
  try {
    if (b.action === "add_note") {
      const kind: NoteKind = b.kind === "cancel" || b.kind === "refund" ? b.kind : "note";
      const doc = await addNote(scope, String(b.key), String(b.text ?? ""), who, kind);
      await logAudit(req, `Added ${kind === "note" ? "note" : `${kind} note`} on ${scope}`, String(b.key).slice(0, 60));
      return NextResponse.json({ success: true, notes: doc.notes, tags: doc.tags });
    }
    if (b.action === "delete_note") {
      const doc = await deleteNote(scope, String(b.key), String(b.noteId || ""));
      return NextResponse.json({ success: true, notes: doc?.notes || [], tags: doc?.tags || [] });
    }
    if (b.action === "set_tags") {
      const doc = await setTags(scope, String(b.key), b.tags);
      await logAudit(req, `Updated tags on ${scope}`, `${String(b.key).slice(0, 60)}: ${doc.tags.join(", ")}`);
      return NextResponse.json({ success: true, notes: doc.notes, tags: doc.tags });
    }
    return NextResponse.json({ success: false, error: "Unknown action." }, { status: 400 });
  } catch (e: any) {
    if (/Write the note|Invalid/.test(e?.message || "")) return NextResponse.json({ success: false, error: e.message }, { status: 400 });
    return serverError("admin notes POST", e, "Could not save. Please try again.");
  }
}
