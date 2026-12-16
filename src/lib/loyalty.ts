import crypto from "crypto";
import { kvDelete, kvGet, kvList, kvPut, newId } from "./kv-store";
import { getOrdersFromDb } from "./orders-store";
import { addCouponToDb, getAllCouponsFromDb, updateCouponInDb } from "./coupons-store";
import { normalizeIndianNumber } from "./whatsapp";
import { emitEvent } from "./automations";
import { getContact } from "./contacts";

/**
 * Zuhi Petals — loyalty, referral and birthday rewards.
 *
 *  - Petals are earned when an order is marked Delivered (never on cancelled orders), multiplied by tier.
 *  - Petals are spent by converting them into a personal single-use coupon (code ZP-…), so redemption
 *    reuses the normal, server-verified checkout coupon flow – pricing code is untouched.
 *  - Every member gets a referral code (REF-…): the friend gets ₹ off, and when the friend's first order
 *    is delivered the referrer earns petals.
 *  - Birthday bonus is credited once a year on the day (IST).
 */
export const PERSONAL_COUPON_PREFIXES = ["ZP-", "REF-"];
export const isPersonalCoupon = (code?: string) => !!code && PERSONAL_COUPON_PREFIXES.some((p) => code.toUpperCase().startsWith(p));

export interface Tier { key: string; name: string; minSpend: number; multiplier: number }
export interface LoyaltySettings {
  id: "loyalty";
  enabled: boolean;
  earnPer100: number; // petals per ₹100 spent (before tier multiplier)
  petalValue: number; // ₹ value of one petal when redeemed
  minRedeem: number; // minimum petals per coupon
  maxRedeemPercent: number; // coupon can cover at most this % of the order (sets the coupon's minimum order)
  couponValidDays: number;
  birthdayPetals: number;
  tiers: Tier[];
  referral: { enabled: boolean; friendDiscount: number; friendMinOrder: number; referrerPetals: number };
}

export interface Wallet {
  id: string; // phone (E.164 without +)
  phone: string;
  name?: string;
  balance: number;
  lifetimePetals: number;
  lifetimeSpend: number;
  tier: string;
  referralCode?: string;
  birthday?: string; // "MM-DD"
  birthdaySetAt?: string;
  lastBirthdayYear?: number;
  createdAt: string;
  updatedAt: string;
}

export interface LedgerEntry {
  id: string;
  phone: string;
  delta: number;
  kind: "earn" | "redeem" | "adjust" | "referral" | "birthday";
  reason: string;
  ref?: string;
  by?: string;
  at: string;
}

const SETTINGS = "site_settings";
const WALLETS = "loyalty_wallets";
const LEDGER = "loyalty_ledger";
const REFERRALS = "loyalty_referrals";
const USES = "loyalty_coupon_uses"; // personal coupons (ZP-/REF-) used on orders

/** One-at-a-time per key, so two taps / two requests can't spend the same petals twice (single Node process). */
const locks = new Map<string, Promise<unknown>>();
async function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) || Promise.resolve();
  let release!: () => void;
  const mine = new Promise<void>((r) => (release = r));
  const chain = prev.then(() => mine);
  locks.set(key, chain);
  try {
    await prev.catch(() => {});
    return await fn();
  } finally {
    release();
    if (locks.get(key) === chain) locks.delete(key);
  }
}
const iso = () => new Date().toISOString();

export const DEFAULT_LOYALTY: LoyaltySettings = {
  id: "loyalty",
  enabled: true,
  earnPer100: 3,
  petalValue: 1,
  minRedeem: 100,
  maxRedeemPercent: 20,
  couponValidDays: 60,
  birthdayPetals: 100,
  tiers: [
    { key: "pearl", name: "Pearl", minSpend: 0, multiplier: 1 },
    { key: "rose", name: "Rose", minSpend: 5000, multiplier: 1.25 },
    { key: "royal", name: "Royal", minSpend: 15000, multiplier: 1.5 },
  ],
  referral: { enabled: true, friendDiscount: 100, friendMinOrder: 699, referrerPetals: 150 },
};

export async function getLoyaltySettings(): Promise<LoyaltySettings> {
  const s = await kvGet<any>(SETTINGS, "loyalty");
  return { ...DEFAULT_LOYALTY, ...(s || {}), referral: { ...DEFAULT_LOYALTY.referral, ...(s?.referral || {}) }, tiers: s?.tiers?.length ? s.tiers : DEFAULT_LOYALTY.tiers };
}

export async function saveLoyaltySettings(input: Partial<LoyaltySettings>): Promise<LoyaltySettings> {
  const cur = await getLoyaltySettings();
  const n = (v: any, d: number, min = 0, max = 100000) => Math.max(min, Math.min(max, Number.isFinite(Number(v)) ? Number(v) : d));
  const s: LoyaltySettings = {
    ...cur,
    enabled: input.enabled ?? cur.enabled,
    earnPer100: n(input.earnPer100, cur.earnPer100, 0, 50),
    petalValue: n(input.petalValue, cur.petalValue, 0.1, 10),
    minRedeem: n(input.minRedeem, cur.minRedeem, 10, 10000),
    maxRedeemPercent: n(input.maxRedeemPercent, cur.maxRedeemPercent, 5, 100),
    couponValidDays: n(input.couponValidDays, cur.couponValidDays, 1, 365),
    birthdayPetals: n(input.birthdayPetals, cur.birthdayPetals, 0, 10000),
    tiers: (Array.isArray(input.tiers) && input.tiers.length ? input.tiers : cur.tiers)
      .slice(0, 6)
      .map((t, i) => ({ key: String(t.key || `tier${i}`).slice(0, 20), name: String(t.name).slice(0, 20), minSpend: n(t.minSpend, 0), multiplier: n(t.multiplier, 1, 1, 5) }))
      .sort((a, b) => a.minSpend - b.minSpend),
    referral: {
      enabled: input.referral?.enabled ?? cur.referral.enabled,
      friendDiscount: n(input.referral?.friendDiscount, cur.referral.friendDiscount, 0, 5000),
      friendMinOrder: n(input.referral?.friendMinOrder, cur.referral.friendMinOrder, 0, 100000),
      referrerPetals: n(input.referral?.referrerPetals, cur.referral.referrerPetals, 0, 10000),
    },
  };
  s.tiers[0].minSpend = 0;
  for (const t of s.tiers) if (!t.name.trim()) t.name = t.key;
  return kvPut(SETTINGS, s);
}

export function tierFor(spend: number, s: LoyaltySettings): Tier {
  return [...s.tiers].reverse().find((t) => spend >= t.minSpend) || s.tiers[0];
}

function referralCodeFrom(name?: string) {
  const base = (name || "ZUHI").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5) || "ZUHI";
  return `REF-${base}${crypto.randomInt(100, 999)}`;
}

/* ---------------- Wallets ---------------- */
export async function getWallet(rawPhone: string, opts: { create?: boolean; name?: string } = {}): Promise<Wallet | null> {
  const phone = normalizeIndianNumber(rawPhone);
  if (!phone) return null;
  const w = await kvGet<Wallet>(WALLETS, phone);
  if (w || !opts.create) return w;
  const s = await getLoyaltySettings();
  const contact = await getContact(phone);
  const fresh: Wallet = {
    id: phone,
    phone,
    name: opts.name || contact?.name,
    balance: 0,
    lifetimePetals: 0,
    lifetimeSpend: 0,
    tier: s.tiers[0].key,
    createdAt: iso(),
    updatedAt: iso(),
  };
  return kvPut(WALLETS, fresh);
}

async function saveWallet(w: Wallet) {
  w.updatedAt = iso();
  return kvPut(WALLETS, w);
}

async function addLedger(e: Omit<LedgerEntry, "id" | "at">) {
  return kvPut<LedgerEntry>(LEDGER, { ...e, id: newId("lg_"), at: iso() });
}

export async function listWallets(): Promise<Wallet[]> {
  return (await kvList<Wallet>(WALLETS)).sort((a, b) => b.lifetimeSpend - a.lifetimeSpend);
}

export async function ledgerFor(rawPhone: string, limit = 30): Promise<LedgerEntry[]> {
  const phone = normalizeIndianNumber(rawPhone);
  return (await kvList<LedgerEntry>(LEDGER)).filter((l) => l.phone === phone).sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

/** Creates the member's referral code + matching coupon the first time it is needed. */
export async function ensureReferralCode(w: Wallet): Promise<string | undefined> {
  const s = await getLoyaltySettings();
  if (!s.referral.enabled) return w.referralCode;
  if (w.referralCode) return w.referralCode;
  for (let i = 0; i < 5; i++) {
    const code = referralCodeFrom(w.name);
    const r = await addCouponToDb({
      code,
      description: `Referral code of ${w.name?.split(" ")[0] || "a Zuhi customer"} – ₹${s.referral.friendDiscount} off`,
      discountType: "fixed",
      discountValue: s.referral.friendDiscount,
      minOrderValue: s.referral.friendMinOrder,
      status: "Active",
    });
    if (r.success) {
      w.referralCode = code;
      await saveWallet(w);
      return code;
    }
  }
  return undefined;
}

export async function adjustPetals(rawPhone: string, delta: number, reason: string, by: string, kind: LedgerEntry["kind"] = "adjust", ref?: string): Promise<Wallet> {
  const phone = normalizeIndianNumber(rawPhone);
  if (!phone) throw new Error("Enter a valid mobile number.");
  return withLock(`w:${phone}`, () => adjustUnlocked(phone, delta, reason, by, kind, ref));
}

async function adjustUnlocked(phone: string, delta: number, reason: string, by: string, kind: LedgerEntry["kind"], ref?: string): Promise<Wallet> {
  const w = await getWallet(phone, { create: true });
  if (!w) throw new Error("Enter a valid mobile number.");
  if (!Number.isFinite(Number(delta))) throw new Error("Enter the number of petals.");
  delta = Math.round(delta);
  if (!delta) throw new Error("Enter the number of petals.");
  if (w.balance + delta < 0) throw new Error(`Balance is only ${w.balance} petals.`);
  w.balance += delta;
  if (delta > 0) w.lifetimePetals += delta;
  await saveWallet(w);
  await addLedger({ phone: w.phone, delta, kind, reason: reason.slice(0, 140), by, ref });
  return w;
}

/** Turns petals into a personal single-use coupon. */
export async function redeemPetals(rawPhone: string, petals: number): Promise<{ code: string; value: number; minOrder: number; expiresAt: string; wallet: Wallet }> {
  const phone = normalizeIndianNumber(rawPhone);
  if (!phone) throw new Error("No petals wallet found.");
  return withLock(`w:${phone}`, () => redeemUnlocked(phone, petals));
}

async function redeemUnlocked(rawPhone: string, petals: number): Promise<{ code: string; value: number; minOrder: number; expiresAt: string; wallet: Wallet }> {
  const s = await getLoyaltySettings();
  if (!s.enabled) throw new Error("Zuhi Petals is paused right now.");
  const w = await getWallet(rawPhone);
  if (!w) throw new Error("No petals wallet found.");
  petals = Math.floor(Number(petals));
  if (!(petals >= s.minRedeem)) throw new Error(`Redeem at least ${s.minRedeem} petals.`);
  if (petals > w.balance) throw new Error(`You have ${w.balance} petals.`);
  const value = Math.round(petals * s.petalValue);
  const minOrder = Math.ceil((value * 100) / s.maxRedeemPercent);
  const expiresAt = new Date(Date.now() + s.couponValidDays * 86_400_000).toISOString();
  // Deduct first (inside the lock), then create the coupon; give petals back if the coupon can't be made
  const code = `ZP-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  let wallet = await adjustUnlocked(w.phone, -petals, `Converted to coupon ${code} (₹${value} off)`, "customer", "redeem", code);
  const r = await addCouponToDb({ code, description: `Zuhi Petals reward (${petals} petals) – single use for +${w.phone}`, discountType: "fixed", discountValue: value, minOrderValue: minOrder, expiresAt, status: "Active" }).catch(() => ({ success: false }));
  if (!r.success) {
    wallet = await adjustUnlocked(w.phone, petals, `Refund – coupon ${code} could not be created`, "system", "adjust", code);
    throw new Error("Could not create your coupon. Your petals are safe – please try again.");
  }
  return { code, value, minOrder, expiresAt, wallet };
}

/* ---------------- Store hooks ---------------- */
interface OrderLike {
  id: string;
  totalAmount: number;
  subtotal?: number;
  discount?: number;
  deliveryCharge?: number;
  customer?: { fullName?: string; phone?: string };
  notes?: string;
}

/** Spend that earns petals: what she paid for products (no delivery fee). */
const earnBase = (o: OrderLike) =>
  Math.max(0, typeof o.subtotal === "number" ? o.subtotal - (o.discount || 0) : o.totalAmount - (o.deliveryCharge || 0));

async function ownerOfZp(code: string): Promise<string | null> {
  const e = (await kvList<LedgerEntry>(LEDGER)).find((l) => l.kind === "redeem" && l.ref?.toUpperCase() === code);
  return e?.phone || null;
}

async function hasPreviousOrders(phone: string, exceptOrderId?: string): Promise<boolean> {
  const last10 = phone.slice(-10);
  const orders = await getOrdersFromDb().catch(() => [] as any[]);
  return orders.some((o: any) => o.id !== exceptOrderId && o.status !== "Cancelled" && String(o.customer?.phone || "").replace(/\D/g, "").slice(-10) === last10);
}

/**
 * Rules for personal codes, checked by server pricing before a discount is given.
 * ZP- (petals) codes: only the owner, once. REF- codes: not your own, first order only.
 * Returns an error message, or null when the code may be used.
 */
export async function checkPersonalCoupon(rawCode: string, rawPhone?: string): Promise<string | null> {
  const code = (rawCode || "").trim().toUpperCase();
  if (!isPersonalCoupon(code)) return null;
  const phone = normalizeIndianNumber(rawPhone || "");
  if (!phone) return "Enter your mobile number to use this code.";
  if (code.startsWith("ZP-")) {
    if (zpTaken(await kvGet<any>(USES, code))) return "This Zuhi Petals coupon has already been used.";
    const owner = await ownerOfZp(code);
    if (owner && owner !== phone) return "This Zuhi Petals coupon belongs to another account. Use the mobile number linked to your account.";
    return null;
  }
  const referrer = (await kvList<Wallet>(WALLETS)).find((w) => w.referralCode === code);
  if (referrer && referrer.phone === phone) return "You can't use your own referral code – share it with a friend instead 💜";
  if (await hasPreviousOrders(phone)) return "Referral codes are for a first order only.";
  return null;
}

const HOLD_MS = 30 * 60_000; // an unpaid online checkout holds a ZP code for 30 min
const zpTaken = (u: any, ref?: string) => !!u && u.ref !== ref && (!!u.orderId || Date.now() - new Date(u.reservedAt || 0).getTime() < HOLD_MS);

/**
 * Atomically claims a personal ZP- code for one checkout (COD order or online payment), so two
 * orders placed at the same moment can't both get the discount. Returns an error message or null.
 */
export async function reservePersonalCoupon(rawCode: string | undefined, rawPhone: string, ref: string): Promise<string | null> {
  const code = (rawCode || "").trim().toUpperCase();
  if (!code.startsWith("ZP-")) return null;
  const phone = normalizeIndianNumber(rawPhone);
  return withLock(`zp:${code}`, async () => {
    if (zpTaken(await kvGet<any>(USES, code), ref)) return "This Zuhi Petals coupon has already been used.";
    await kvPut(USES, { id: code, phone, ref, reservedAt: iso() });
    return null;
  });
}

/**
 * Called right after an order is created (awaited, before the response): records personal-coupon use
 * so a ZP- code can't be used twice, and opens a pending referral.
 */
export async function onOrderPlaced(order: OrderLike, couponCode?: string): Promise<void> {
  try {
    const code = (couponCode || "").toUpperCase();
    if (!code || !isPersonalCoupon(code) || !order.customer?.phone) return;
    const phone = normalizeIndianNumber(order.customer.phone);
    if (code.startsWith("ZP-")) {
      await kvPut(USES, { id: code, orderId: order.id, phone, at: iso(), reservedAt: iso() });
      const c = (await getAllCouponsFromDb()).find((x) => x.code.toUpperCase() === code);
      if (c) await updateCouponInDb(c.id, { status: "Inactive" });
      return;
    }
    const referrer = (await kvList<Wallet>(WALLETS)).find((w) => w.referralCode === code);
    if (!phone || !referrer || referrer.phone === phone) return;
    if (await hasPreviousOrders(phone, order.id)) return; // only a friend's first order counts
    await kvPut(REFERRALS, { id: order.id, orderId: order.id, friendPhone: phone, referrerPhone: referrer.phone, code, status: "pending", createdAt: iso() });
  } catch (e: any) {
    console.warn("loyalty onOrderPlaced:", e?.message);
  }
}

/** Called when an order is Cancelled: takes back petals earned on it, voids/reverses the referral, frees an unused-order ZP coupon. */
export async function onOrderCancelled(order: OrderLike & { notes?: string }): Promise<void> {
  try {
    const ledger = await kvList<LedgerEntry>(LEDGER);
    const undo = async (kind: LedgerEntry["kind"], label: string) => {
      for (const e of ledger.filter((l) => l.ref === order.id && l.kind === kind && l.delta > 0)) {
        if (ledger.some((l) => l.ref === `${order.id}:${kind}:reversal` && l.phone === e.phone)) continue;
        const w = await getWallet(e.phone);
        const take = Math.min(e.delta, w?.balance || 0);
        if (take > 0) await adjustPetals(e.phone, -take, `${label} – order ${order.id} cancelled`, "system", "adjust", `${order.id}:${kind}:reversal`);
      }
    };
    await undo("earn", "Petals reversed");
    await undo("referral", "Referral reward reversed");
    const ref = await kvGet<any>(REFERRALS, order.id);
    if (ref && ref.status !== "void") await kvPut(REFERRALS, { ...ref, status: "void", voidedAt: iso() });
    // A ZP coupon used on a cancelled order is given back (if still valid)
    const use = (await kvList<any>(USES)).find((u) => u.orderId === order.id);
    if (use) {
      await kvDelete(USES, use.id);
      const c = (await getAllCouponsFromDb()).find((x) => x.code.toUpperCase() === use.id);
      if (c && (!c.expiresAt || new Date(c.expiresAt).getTime() > Date.now())) await updateCouponInDb(c.id, { status: "Active" });
    }
  } catch (e: any) {
    console.warn("loyalty onOrderCancelled:", e?.message);
  }
}

/** Called when an order is marked Delivered: earn petals, settle referral rewards. */
export async function onOrderDelivered(order: OrderLike): Promise<number> {
  const phone = normalizeIndianNumber(order.customer?.phone || "");
  if (!phone) return 0;
  return withLock(`deliver:${order.id}`, () => deliverUnlocked(order, phone));
}

async function deliverUnlocked(order: OrderLike, phone: string): Promise<number> {
  try {
    const s = await getLoyaltySettings();
    if (!s.enabled || !order.customer?.phone) return 0;
    if ((await kvList<LedgerEntry>(LEDGER)).some((l) => l.phone === phone && l.ref === order.id && l.kind === "earn")) return 0;

    const w = (await getWallet(phone, { create: true, name: order.customer.fullName }))!;
    const tier = tierFor(w.lifetimeSpend, s);
    const base = earnBase(order);
    const petals = Math.floor((base / 100) * s.earnPer100 * tier.multiplier);
    w.lifetimeSpend += base;
    const before = w.tier;
    w.tier = tierFor(w.lifetimeSpend, s).key;
    await saveWallet(w);
    if (petals > 0) await adjustPetals(phone, petals, `Order ${order.id} delivered (${tier.name} ×${tier.multiplier})`, "system", "earn", order.id);
    const after = (await getWallet(phone))!;
    const code = await ensureReferralCode(after);
    if (petals > 0) {
      await emitEvent("petals_earned", {
        phone,
        name: order.customer.fullName,
        refId: `${order.id}-petals`,
        petals,
        balance: after.balance,
        referralCode: code,
        tierName: s.tiers.find((t) => t.key === after.tier)?.name,
        tierUp: before !== after.tier,
      });
    }

    const ref = await kvGet<any>(REFERRALS, order.id);
    if (ref && ref.status === "pending" && s.referral.enabled && s.referral.referrerPetals > 0) {
      await kvPut(REFERRALS, { ...ref, status: "rewarding" });
      const rw = await adjustPetals(ref.referrerPhone, s.referral.referrerPetals, `Friend's first order ${order.id} delivered`, "system", "referral", order.id);
      await kvPut(REFERRALS, { ...ref, status: "rewarded", rewardedAt: iso() });
      await emitEvent("referral_reward", { phone: ref.referrerPhone, name: rw.name, refId: `${order.id}-referral`, petals: s.referral.referrerPetals, balance: rw.balance, referralCode: rw.referralCode });
    }
    return petals;
  } catch (e: any) {
    console.warn("loyalty onOrderDelivered:", e?.message);
    return 0;
  }
}

export async function setBirthday(rawPhone: string, mmdd: string): Promise<Wallet> {
  if (!/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(mmdd)) throw new Error("Pick a valid date.");
  const w = await getWallet(rawPhone, { create: true });
  if (!w) throw new Error("Add your mobile number to your profile first.");
  if (w.birthday && w.birthday !== mmdd) throw new Error("Birthday is already saved. Message us on WhatsApp to change it.");
  if (!w.birthday) w.birthdaySetAt = iso();
  w.birthday = mmdd;
  return saveWallet(w);
}

/** Runs once a day from the automation worker. */
export async function runBirthdays(): Promise<number> {
  const s = await getLoyaltySettings();
  if (!s.enabled || s.birthdayPetals <= 0) return 0;
  const ist = new Date(Date.now() + 330 * 60_000);
  const today = `${String(ist.getUTCMonth() + 1).padStart(2, "0")}-${String(ist.getUTCDate()).padStart(2, "0")}`;
  const year = ist.getUTCFullYear();
  let n = 0;
  for (const w of await kvList<Wallet>(WALLETS)) {
    if (w.birthday !== today || w.lastBirthdayYear === year) continue;
    // Saved less than 30 days ago (e.g. set on the day itself) → the gift starts from next year
    if (w.birthdaySetAt && Date.now() - new Date(w.birthdaySetAt).getTime() < 30 * 86_400_000) continue;
    w.lastBirthdayYear = year;
    await saveWallet(w);
    const after = await adjustPetals(w.phone, s.birthdayPetals, `Birthday gift ${year}`, "system", "birthday", `bday-${year}`);
    await emitEvent("birthday", { phone: w.phone, name: w.name, refId: `bday-${w.phone}-${year}`, petals: s.birthdayPetals, balance: after.balance, referralCode: after.referralCode });
    n++;
  }
  return n;
}

export async function loyaltyStats() {
  const wallets = await kvList<Wallet>(WALLETS);
  const ledger = await kvList<LedgerEntry>(LEDGER);
  const refs = await kvList<any>(REFERRALS);
  return {
    members: wallets.length,
    outstanding: wallets.reduce((n, w) => n + w.balance, 0),
    issued: ledger.filter((l) => l.delta > 0).reduce((n, l) => n + l.delta, 0),
    redeemed: -ledger.filter((l) => l.kind === "redeem").reduce((n, l) => n + l.delta, 0),
    referralsPending: refs.filter((r) => r.status === "pending").length,
    referralsRewarded: refs.filter((r) => r.status === "rewarded").length,
    byTier: wallets.reduce((m: Record<string, number>, w) => ({ ...m, [w.tier]: (m[w.tier] || 0) + 1 }), {}),
  };
}
