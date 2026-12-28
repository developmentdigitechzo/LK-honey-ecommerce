import { NextResponse } from "next/server";

/**
 * Safe request-body parsing for API routes.
 * Malformed JSON, a JSON `null`, an array or any non-object body is a 400 with a generic message
 * (the parser's own error text is never sent to the client).
 */
export type JsonBody = Record<string, any>;

export async function readJsonObject(
  req: { json(): Promise<any> }
): Promise<{ ok: true; body: JsonBody } | { ok: false; res: NextResponse }> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return { ok: false, res: badRequest("Invalid request body.") };
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, res: badRequest("Invalid request body.") };
  }
  return { ok: true, body: body as JsonBody };
}

export function badRequest(error: string, code?: string): NextResponse {
  return NextResponse.json({ success: false, error, ...(code ? { code } : {}) }, { status: 400 });
}

/** Generic 500: details go to the server log only. */
export function serverError(where: string, err: unknown, message = "Something went wrong. Please try again."): NextResponse {
  console.error(`${where} error:`, (err as any)?.message || err);
  return NextResponse.json({ success: false, error: message }, { status: 500 });
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A trimmed string of at most `max` characters, or null when the value is not a string / too long / empty (when required). */
export function str(v: unknown, max: number, { required = false } = {}): string | null | undefined {
  if (v === undefined || v === null || v === "") return required ? null : undefined;
  if (typeof v !== "string") return null;
  const t = v.trim();
  if (required && !t) return null;
  if (t.length > max) return null;
  return t;
}

export function isValidEmail(v: unknown): v is string {
  return typeof v === "string" && v.trim().length <= 254 && EMAIL_RE.test(v.trim());
}
