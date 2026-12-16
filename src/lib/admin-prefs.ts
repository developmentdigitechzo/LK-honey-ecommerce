import { kvGet, kvPut } from "./kv-store";

/** Small admin-only preferences (not shown to shoppers). Today: the low-stock threshold. */
export interface AdminPrefs {
  id: "prefs";
  lowStockThreshold: number;
  updatedAt: string;
}

export const DEFAULT_LOW_STOCK = 5;
export const MAX_LOW_STOCK = 1000;

/** Whole number from 0 to 1000; anything else falls back to the default (5). */
export function cleanThreshold(v: unknown): number {
  const n = typeof v === "string" && v.trim() === "" ? NaN : Number(v);
  if (!Number.isFinite(n)) return DEFAULT_LOW_STOCK;
  return Math.min(MAX_LOW_STOCK, Math.max(0, Math.floor(n)));
}

export async function getAdminPrefs(): Promise<AdminPrefs> {
  const d = await kvGet<AdminPrefs>("admin_prefs", "prefs");
  return { id: "prefs", lowStockThreshold: cleanThreshold(d?.lowStockThreshold ?? DEFAULT_LOW_STOCK), updatedAt: d?.updatedAt || "" };
}

export async function saveAdminPrefs(patch: { lowStockThreshold?: unknown }): Promise<AdminPrefs> {
  const cur = await getAdminPrefs();
  const next: AdminPrefs = {
    id: "prefs",
    lowStockThreshold: patch.lowStockThreshold === undefined ? cur.lowStockThreshold : cleanThreshold(patch.lowStockThreshold),
    updatedAt: new Date().toISOString(),
  };
  return kvPut("admin_prefs", next);
}
