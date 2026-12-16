import { kvGet, kvPut, newId } from "./kv-store";

/**
 * Staff-only notes and tags kept next to orders and customers (never shown to shoppers).
 * - Order notes: internal remarks, cancel reason and refund note.
 * - Customer notes + tags: simple CRM ("wholesale", "gift buyer", "call back").
 * Stored in the shared document store (PostgreSQL `lk_kv`, or JSON files without a database).
 */
export type NoteKind = "note" | "cancel" | "refund";

export interface AdminNote {
  id: string;
  at: string;
  by: string;
  kind: NoteKind;
  text: string;
}

export interface NotesDoc {
  id: string;
  notes: AdminNote[];
  tags: string[];
  updatedAt: string;
}

export type NotesScope = "order" | "customer";

const C = "admin_notes";
export const MAX_NOTES = 50;
export const MAX_NOTE_LENGTH = 600;
export const MAX_TAGS = 12;
export const MAX_TAG_LENGTH = 24;

/** Key for one order or customer: only safe characters, so it can never collide across scopes. */
export function notesKey(scope: NotesScope, key: string): string | null {
  const k = String(key || "").trim().toLowerCase().replace(/[^a-z0-9:@._+-]/g, "").slice(0, 100);
  if (!k || (scope !== "order" && scope !== "customer")) return null;
  return `${scope}:${k}`;
}

/** Clean a tag list: trimmed, lower-cased words, no duplicates, no markup. */
export function cleanTags(input: unknown): string[] {
  const raw = Array.isArray(input) ? input : [];
  const out: string[] = [];
  for (const t of raw) {
    const s = String(t ?? "")
      .replace(/[<>"'`]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase()
      .slice(0, MAX_TAG_LENGTH);
    if (s && !out.includes(s)) out.push(s);
    if (out.length >= MAX_TAGS) break;
  }
  return out;
}

export function cleanNoteText(input: unknown): string {
  return String(input ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_NOTE_LENGTH);
}

export async function getNotes(scope: NotesScope, key: string): Promise<NotesDoc | null> {
  const id = notesKey(scope, key);
  return id ? kvGet<NotesDoc>(C, id) : null;
}

async function load(id: string): Promise<NotesDoc> {
  return (await kvGet<NotesDoc>(C, id)) || { id, notes: [], tags: [], updatedAt: new Date().toISOString() };
}

export async function addNote(scope: NotesScope, key: string, text: string, by: string, kind: NoteKind = "note"): Promise<NotesDoc> {
  const id = notesKey(scope, key);
  const clean = cleanNoteText(text);
  if (!id) throw new Error("Invalid note target");
  if (!clean) throw new Error("Write the note first");
  const doc = await load(id);
  const at = new Date().toISOString();
  doc.notes = [{ id: newId("n_"), at, by: String(by || "admin").slice(0, 120), kind, text: clean }, ...doc.notes].slice(0, MAX_NOTES);
  doc.updatedAt = at;
  return kvPut(C, doc);
}

export async function setTags(scope: NotesScope, key: string, tags: unknown): Promise<NotesDoc> {
  const id = notesKey(scope, key);
  if (!id) throw new Error("Invalid tag target");
  const doc = await load(id);
  doc.tags = cleanTags(tags);
  doc.updatedAt = new Date().toISOString();
  return kvPut(C, doc);
}

export async function deleteNote(scope: NotesScope, key: string, noteId: string): Promise<NotesDoc | null> {
  const id = notesKey(scope, key);
  if (!id) return null;
  const doc = await kvGet<NotesDoc>(C, id);
  if (!doc) return null;
  doc.notes = doc.notes.filter((n) => n.id !== noteId);
  doc.updatedAt = new Date().toISOString();
  return kvPut(C, doc);
}
