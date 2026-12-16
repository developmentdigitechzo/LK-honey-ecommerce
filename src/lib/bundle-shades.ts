/**
 * Pure client-safe helpers for per-card bundle shades.
 * Supports both per-card format:
 *   "Card A: Beige, Chocolate\nCard B: Blue, Ice Mint"
 * and legacy flat comma-separated format:
 *   "Beige, Chocolate, Blue"
 */
export function parseBundleCardShades(raw?: string): Record<string, string[]> {
  const text = String(raw || "").trim();
  if (!text) return {};
  const lines = text
    .split(/\r?\n|\|/)
    .map((l) => l.trim())
    .filter(Boolean);
  const result: Record<string, string[]> = {};
  let hasCardPrefix = false;
  for (const line of lines) {
    const m = line.match(/^(Card\s+[A-Z0-9]+|Main)\s*:\s*(.+)$/i);
    if (m) {
      hasCardPrefix = true;
      const key = m[1].replace(/\s+/g, " ").replace(/^card/i, "Card").trim();
      const shades = m[2]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (shades.length > 0) result[key] = shades;
    }
  }
  if (hasCardPrefix) return result;
  const flat = text
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (flat.length > 0) result._default = flat;
  return result;
}

export function getBundleAllShades(raw?: string): string[] {
  const parsed = parseBundleCardShades(raw);
  const seen = new Set<string>();
  const all: string[] = [];
  for (const list of Object.values(parsed)) {
    for (const s of list) {
      if (!seen.has(s.toLowerCase())) {
        seen.add(s.toLowerCase());
        all.push(s);
      }
    }
  }
  return all;
}
