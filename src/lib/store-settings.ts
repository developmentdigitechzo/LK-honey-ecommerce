import fs from "fs";
import { BRAND, fullAddress } from "@/config/brand";
import { kvGet, kvPut } from "./kv-store";
import { seedDir } from "./data-dir";
import { cached, invalidateAndRevalidate } from "./cache";
import { DEFAULT_SHIPPING_CONFIG, normalizeShippingTiers, type ShippingConfig, type ShippingMode } from "./shipping";

/**
 * Store-wide operational settings (Admin → Settings).
 * Stored as one document in the shared store (lk_kv: collection "settings", id "store"; JSON fallback src/data/kv/).
 * Defaults come from src/config/brand.ts and the committed seed src/data/store-settings.json.
 * Anything the client has not confirmed (delivery charges, COD, GST, returns) defaults to OFF / empty.
 */
export interface StoreSettings extends ShippingConfig {
  storeName: string;
  storeEmail: string;
  storePhone: string;
  storeAddress: string;
  shopTimings: string;
  // SMTP (env SMTP_* wins over these)
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
  senderName?: string;
  // Cash on delivery: PENDING client decision, off by default
  codEnabled?: boolean;
  /** Extra fee for COD orders (₹). */
  codFee?: number;
  /** COD allowed only up to this order value (₹). 0 = no limit. */
  codMaxOrderValue?: number;
  /** PENDING: whether listed prices include GST. null = not confirmed (no GST line is shown). */
  pricesIncludeGst?: boolean | null;
}

const C = "settings";
const ID = "store";

function seedFile(): Partial<StoreSettings> {
  try {
    const f = seedDir("store-settings.json");
    if (!fs.existsSync(f)) return {};
    return JSON.parse(fs.readFileSync(f, "utf-8") || "{}");
  } catch {
    return {};
  }
}

export function defaultStoreSettings(): StoreSettings {
  return {
    storeName: BRAND.name,
    storeEmail: BRAND.contact.email,
    storePhone: BRAND.contact.phoneDisplay,
    storeAddress: fullAddress(),
    shopTimings: "",
    smtpHost: "smtp.gmail.com",
    smtpPort: 465,
    smtpUser: "",
    smtpPass: "",
    senderName: BRAND.name,
    ...DEFAULT_SHIPPING_CONFIG,
    codEnabled: false,
    codFee: 0,
    codMaxOrderValue: 0,
    pricesIncludeGst: null,
    ...seedFile(),
  };
}

const num = (v: unknown, min = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, n) : undefined;
};
const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);

/** Whitelists and clamps an admin update. Unknown keys are dropped. */
export function sanitizeSettingsUpdate(body: Record<string, any>): Partial<StoreSettings> {
  const out: Partial<StoreSettings> = {
    storeName: str(body.storeName, 120),
    storeEmail: str(body.storeEmail, 160),
    storePhone: str(body.storePhone, 40),
    storeAddress: str(body.storeAddress, 400),
    shopTimings: str(body.shopTimings, 120),
    smtpHost: str(body.smtpHost, 160),
    smtpPort: body.smtpPort !== undefined && body.smtpPort !== "" ? num(body.smtpPort, 1) : undefined,
    smtpUser: str(body.smtpUser, 160),
    // blank = keep the saved password
    smtpPass: typeof body.smtpPass === "string" && body.smtpPass.trim() ? body.smtpPass : undefined,
    senderName: str(body.senderName, 120),
    shippingMode: ["pending", "free", "flat", "tiers"].includes(body.shippingMode) ? (body.shippingMode as ShippingMode) : undefined,
    flatFee: body.flatFee !== undefined ? num(body.flatFee) : undefined,
    homeState: str(body.homeState, 60),
    otherStatesFee:
      body.otherStatesFee === null || body.otherStatesFee === ""
        ? null
        : body.otherStatesFee !== undefined
        ? num(body.otherStatesFee)
        : undefined,
    shippingTiers: Array.isArray(body.shippingTiers) ? normalizeShippingTiers(body.shippingTiers).slice(0, 10) : undefined,
    freeShippingAbove: body.freeShippingAbove !== undefined ? num(body.freeShippingAbove) : undefined,
    serviceableStates: Array.isArray(body.serviceableStates)
      ? body.serviceableStates.map((s: any) => String(s).trim().slice(0, 60)).filter(Boolean).slice(0, 40)
      : undefined,
    courierName: str(body.courierName, 60),
    deliveryEstimate: str(body.deliveryEstimate, 60),
    pendingNote: str(body.pendingNote, 240),
    // only a real boolean true turns COD on (Boolean("false") would be true)
    codEnabled: body.codEnabled !== undefined ? body.codEnabled === true : undefined,
    codFee: body.codFee !== undefined ? num(body.codFee) : undefined,
    codMaxOrderValue: body.codMaxOrderValue !== undefined ? num(body.codMaxOrderValue) : undefined,
    pricesIncludeGst:
      body.pricesIncludeGst === null || body.pricesIncludeGst === "" ? null : body.pricesIncludeGst !== undefined ? Boolean(body.pricesIncludeGst) : undefined,
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined)) as Partial<StoreSettings>;
}

async function loadStoreSettings(): Promise<StoreSettings> {
  const defaults = defaultStoreSettings();
  const saved = await kvGet<any>(C, ID);
  if (!saved) return defaults;
  const { id: _id, updatedAt: _u, ...rest } = saved;
  return { ...defaults, ...rest };
}

/** Store settings, cached ~30 s in-process (every price quote and page reads them). `fresh` bypasses the cache. */
export async function getStoreSettingsFromDb(opts?: { fresh?: boolean }): Promise<StoreSettings> {
  try {
    return await cached("settings", "store", { ttlSeconds: 30, fresh: opts?.fresh }, loadStoreSettings);
  } catch (err: any) {
    console.error("Store settings read failed, using defaults:", err?.message);
    return defaultStoreSettings();
  }
}

export async function updateStoreSettingsInDb(updates: Partial<StoreSettings>): Promise<StoreSettings> {
  const current = await getStoreSettingsFromDb({ fresh: true });
  const next: StoreSettings = { ...current, ...sanitizeSettingsUpdate(updates as Record<string, any>) };
  await kvPut(C, { id: ID, ...next, updatedAt: new Date().toISOString() });
  invalidateAndRevalidate("settings");
  return next;
}

/** Settings safe to show to visitors (no SMTP details). */
export function publicStoreSettings(s: StoreSettings): Omit<StoreSettings, "smtpHost" | "smtpPort" | "smtpUser" | "smtpPass"> {
  const { smtpHost: _h, smtpPort: _p, smtpUser: _u, smtpPass: _pw, ...rest } = s;
  return rest;
}
