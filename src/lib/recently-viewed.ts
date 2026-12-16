/** Recently viewed products: client-only, this browser only (localStorage). Nothing is sent to the server. */
export const RECENT_KEY = "lk_recent";
const MAX = 8;

export function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function pushRecent(productId: string): string[] {
  const next = [productId, ...readRecent().filter((x) => x !== productId)].slice(0, MAX);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {}
  return next;
}
