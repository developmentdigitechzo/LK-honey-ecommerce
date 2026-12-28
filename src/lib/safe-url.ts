/**
 * Link safety for admin-supplied or server-supplied URLs shown as hrefs.
 * Allowed: same-site paths ("/shop", never "//host" or with a backslash) and https URLs. Anything else (javascript:, data:, http:) returns "".
 */
export function safeHref(u: unknown): string {
  const t = typeof u === "string" ? u.trim() : "";
  if (!t || /[\s\\\u0000-\u001f]/.test(t)) return "";
  if (t.startsWith("/") && !t.startsWith("//")) return t;
  return /^https:\/\/[^\s]+$/i.test(t) ? t : "";
}

/** True for an https URL only (for links that always leave the site, such as a courier tracking page). */
export const isHttpsUrl = (u: unknown): boolean => typeof u === "string" && /^https:\/\/[^\s\\]+$/i.test(u.trim());
