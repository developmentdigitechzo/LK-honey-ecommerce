/**
 * Refill (repeat-order) reminders.
 *
 * The owner says how many days a pack "typically lasts" (for example 500 g = 30 days, 1 kg = 60 days).
 * The reminder goes out that many days after the order was DELIVERED, with a one-tap reorder link.
 * This is only a timing guess for reminders: it is never shown to customers as a health or usage claim.
 */
export interface RefillConfig {
  /** Used for any pack that has no number of its own. */
  defaultDays: number;
  /** By pack size, keyed by normPack("500 g") = "500g". */
  packDays: Record<string, number>;
  /** By product and pack, keyed `${productId}|${normPack(size)}`. Wins over packDays. */
  productDays: Record<string, number>;
}

export const DEFAULT_REFILL: RefillConfig = {
  defaultDays: 30,
  packDays: { "500g": 30, "1kg": 60 },
  productDays: {},
};

export const MIN_REFILL_DAYS = 1;
export const MAX_REFILL_DAYS = 365;

/** "500 g" / "500G" / "500 gm" -> "500g"; "1 kg" -> "1kg". */
export function normPack(size?: string): string {
  return String(size || "")
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/(gms|gm|grams|gram)$/, "g")
    .replace(/(kgs|kilograms|kilogram|kilo)$/, "kg");
}

const clampDays = (n: unknown): number | null => {
  const v = Math.round(Number(n));
  return Number.isFinite(v) && v >= MIN_REFILL_DAYS ? Math.min(MAX_REFILL_DAYS, v) : null;
};

/** Cleans what the admin typed: drops empty/invalid entries, clamps to 1–365 days. */
export function sanitizeRefill(input: any, base: RefillConfig = DEFAULT_REFILL): RefillConfig {
  const out: RefillConfig = {
    defaultDays: clampDays(input?.defaultDays) ?? base.defaultDays,
    packDays: {},
    productDays: {},
  };
  const src = input && typeof input === "object" ? input : base;
  for (const [k, v] of Object.entries(src.packDays || {})) {
    const key = normPack(k);
    const d = clampDays(v);
    if (key && d) out.packDays[key] = d;
  }
  for (const [k, v] of Object.entries(src.productDays || {})) {
    const [pid, pack] = String(k).split("|");
    const d = clampDays(v);
    if (pid && pack && d) out.productDays[`${pid}|${normPack(pack)}`] = d;
  }
  return out;
}

export interface RefillItem {
  id?: string;
  name?: string;
  weight?: string;
  quantity?: number;
}

/** How many days this item typically lasts: product+pack, then pack size, then the default. */
export function refillDaysFor(cfg: RefillConfig | undefined, item: RefillItem): number {
  const c = cfg || DEFAULT_REFILL;
  const pack = normPack(item.weight);
  return c.productDays?.[`${item.id}|${pack}`] ?? c.packDays?.[pack] ?? c.defaultDays ?? DEFAULT_REFILL.defaultDays;
}

/**
 * When to remind: `days` after delivery for the item that runs out first. Returns null for an empty order.
 * `item` is the product the message talks about.
 */
export function planRefill(items: RefillItem[] | undefined, cfg: RefillConfig | undefined, deliveredAt: Date): { dueAt: Date; days: number; item: RefillItem } | null {
  const list = (items || []).filter((i) => i && (i.name || i.id));
  if (!list.length) return null;
  let best: { days: number; item: RefillItem } | null = null;
  for (const item of list) {
    const days = refillDaysFor(cfg, item);
    if (!best || days < best.days) best = { days, item };
  }
  return { dueAt: new Date(deliveredAt.getTime() + best!.days * 86_400_000), days: best!.days, item: best!.item };
}
