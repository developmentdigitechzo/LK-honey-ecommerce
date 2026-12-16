import fs from "fs";
import { BRAND, fullAddress } from "@/config/brand";
import { kvGet, kvPut } from "./kv-store";
import { seedDir } from "./data-dir";
import { cached, invalidateAndRevalidate } from "./cache";
import { MAX_MONEY, parseMoney } from "./validation";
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

/**
 * Strict check of an admin settings update BEFORE it is sanitised: text / NaN / null / negative / huge amounts are
 * rejected with a message instead of being silently turned into 0 (which would, for example, make delivery free).
 * Returns a user-facing message, or null when fine. Only the fields that are present are checked.
 */
export function validateSettingsInput(body: Record<string, any>): string | null {
  const money = (key: string, label: string, { nullable = false } = {}): string | null => {
    const v = body[key];
    if (v === undefined) return null;
    if (nullable && (v === null || v === "")) return null;
    return parseMoney(v) === null ? `${label} must be a number from 0 to ${MAX_MONEY.toLocaleString("en-IN")}.` : null;
  };
  if (body.storeName !== undefined && (typeof body.storeName !== "string" || !body.storeName.trim())) return "Store name cannot be empty.";
  for (const k of ["storeEmail", "storePhone", "storeAddress", "shopTimings", "senderName", "homeState", "courierName", "deliveryEstimate", "pendingNote", "smtpHost", "smtpUser"]) {
    if (body[k] !== undefined && body[k] !== null && typeof body[k] !== "string") return "Text fields must be text.";
  }
  if (body.storeEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(body.storeEmail).trim())) return "Enter a valid store email address.";
  if (body.shippingMode !== undefined && !["pending", "free", "flat", "tiers"].includes(body.shippingMode)) return "Choose how delivery is charged.";
  const e =
    money("flatFee", "Flat fee") ||
    money("otherStatesFee", "Fee outside home state", { nullable: true }) ||
    money("freeShippingAbove", "Free delivery above") ||
    money("codFee", "COD fee") ||
    money("codMaxOrderValue", "COD up to order value");
  if (e) return e;
  if (body.shippingTiers !== undefined) {
    if (!Array.isArray(body.shippingTiers)) return "Delivery rules must be a list.";
    if (body.shippingTiers.length > 10) return "At most 10 delivery rules.";
    for (const t of body.shippingTiers) {
      if (parseMoney(t?.minSubtotal) === null || parseMoney(t?.fee) === null) return `Each delivery rule needs numbers from 0 to ${MAX_MONEY.toLocaleString("en-IN")}.`;
    }
  }
  if (body.smtpPort !== undefined && body.smtpPort !== "" && body.smtpPort !== null) {
    const n = Number(body.smtpPort);
    if (!Number.isInteger(n) || n < 1 || n > 65535) return "SMTP port must be a whole number from 1 to 65535.";
  }
  if (body.serviceableStates !== undefined && !Array.isArray(body.serviceableStates)) return "States must be a list.";
  return null;
}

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

/** Store settings, cached ~30 s in-process (every price quote and page reads them). `fresh` bypasses the cache; `strict` throws on a read error instead of returning defaults. */
export async function getStoreSettingsFromDb(opts?: { fresh?: boolean; strict?: boolean }): Promise<StoreSettings> {
  try {
    return await cached("settings", "store", { ttlSeconds: 30, fresh: opts?.fresh }, loadStoreSettings);
  } catch (err: any) {
    // The money path (priceCart) passes strict: a failed read must not silently price with defaults (COD on, default fees).
    if (opts?.strict) throw err;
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
