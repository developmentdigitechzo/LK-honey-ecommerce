import fs from "fs";
import path from "path";
import { getDbPool } from "./db";

export interface StoreSettings {
  storeName: string;
  storeEmail: string;
  storePhone: string;
  storeAddress: string;
  shopTimings: string;
  // SMTP Email Server settings
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
  senderName?: string;
  // Delivery & Shipping Tiers
  tier1MaxAmount?: number;     // e.g. 499 (0 to 499)
  tier1DeliveryFee?: number;   // e.g. 40
  tier2MaxAmount?: number;     // e.g. 998 (500 to 998)
  tier2DeliveryFee?: number;   // e.g. 25
  freeShippingMinAmount?: number; // e.g. 999 (999 and above FREE)
  tier3DeliveryFee?: number;   // delivery charge for 10+ hijabs. 0 = free
  // Category- & State-based Shipping Rates (3-Tier Editable)
  tnTier1MaxHijabs?: number;
  tnTier1Fee?: number;
  tnTier2MaxHijabs?: number;
  tnTier2Fee?: number;
  tnTier3Fee?: number;
  tnUpTo4Fee?: number;
  tnAbove4Fee?: number;
  tnDeliveryDays?: string;
  otherTier1MaxHijabs?: number;
  otherTier1Fee?: number;
  otherTier2MaxHijabs?: number;
  otherTier2Fee?: number;
  otherTier3Fee?: number;
  otherStatesFee?: number;
  otherStatesCourier?: string;
  otherStatesDeliveryDays?: string;
  freeShippingMinHijabs?: number;
  handbagWeightUnits?: number;
  // Temporary Free Shipping Offer
  promoFreeShippingEnabled?: boolean;
  promoFreeShippingMinAmount?: number;
  promoFreeShippingEndDate?: string;
  promoFreeShippingBannerEnabled?: boolean;
  promoFreeShippingBannerText?: string;
}

const SETTINGS_FILE = path.join(process.cwd(), "src", "data", "store-settings.json");

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: "Zuhi Hijabs",
  storeEmail: "zuhihijabsofficial@gmail.com",
  storePhone: "+91 70106 81385",
  storeAddress: "5/9A, Raja Garden, Paper Mills Rd, Peravallur, Chennai, Tamil Nadu - 600082",
  shopTimings: "11:00 AM – 10:00 PM",
  smtpHost: "smtp.gmail.com",
  smtpPort: 465,
  smtpUser: "",
  smtpPass: "",
  senderName: "Zuhi Hijabs",
  tier1MaxAmount: 499,
  tier1DeliveryFee: 40,
  tier2MaxAmount: 998,
  tier2DeliveryFee: 25,
  freeShippingMinAmount: 999,
  tier3DeliveryFee: 0,
  tnTier1MaxHijabs: 3,
  tnTier1Fee: 50,
  tnTier2MaxHijabs: 6,
  tnTier2Fee: 100,
  tnTier3Fee: 150,
  tnUpTo4Fee: 50,
  tnAbove4Fee: 100,
  tnDeliveryDays: "2 to 3 days",
  otherTier1MaxHijabs: 3,
  otherTier1Fee: 80,
  otherTier2MaxHijabs: 6,
  otherTier2Fee: 150,
  otherTier3Fee: 150,
  otherStatesFee: 80,
  otherStatesCourier: "India Post",
  otherStatesDeliveryDays: "5 to 7 days",
  freeShippingMinHijabs: 10,
  handbagWeightUnits: 3,
  promoFreeShippingEnabled: false,
  promoFreeShippingMinAmount: 400,
  promoFreeShippingEndDate: "",
  promoFreeShippingBannerEnabled: true,
  promoFreeShippingBannerText: "Limited-Time Offer: FREE Shipping on all orders ₹400 & above!",
};

export function calculateDeliveryCharge(
  subtotal: number,
  settings?: {
    tier1MaxAmount?: number;
    tier1DeliveryFee?: number;
    tier2MaxAmount?: number;
    tier2DeliveryFee?: number;
    freeShippingMinAmount?: number;
    tier3DeliveryFee?: number;
  },
  itemCount?: number
): number {
  if (subtotal <= 0) return 0;

  const t1Max = Number(settings?.tier1MaxAmount ?? 499);
  const t1Fee = Number(settings?.tier1DeliveryFee ?? 40);
  const t2Max = Number(settings?.tier2MaxAmount ?? 998);
  const t2Fee = Number(settings?.tier2DeliveryFee ?? 25);
  const t3Fee = Math.max(0, Number(settings?.tier3DeliveryFee ?? 0) || 0);

  // 1. Tier 3: 10 or more hijabs. The admin sets the charge (0 = free delivery)
  if (itemCount !== undefined && itemCount >= 10) {
    return t3Fee;
  }

  // 2. Base Tier 1 fee for small orders
  if (subtotal <= t1Max) {
    return t1Fee;
  }

  // 3. Mid Tier 2 fee for orders up to tier2Max
  if (subtotal <= t2Max) {
    return t2Fee;
  }

  // 4. Tier 3 fee for orders above tier2Max
  return t3Fee;
}

export function mapDbRowToStoreSettings(row: any): StoreSettings {
  return {
    storeName: row.store_name || DEFAULT_SETTINGS.storeName,
    storeEmail: row.store_email || DEFAULT_SETTINGS.storeEmail,
    storePhone: row.store_phone || DEFAULT_SETTINGS.storePhone,
    storeAddress: row.store_address || DEFAULT_SETTINGS.storeAddress,
    shopTimings: row.shop_timings || DEFAULT_SETTINGS.shopTimings,
    smtpHost: row.smtp_host || DEFAULT_SETTINGS.smtpHost,
    smtpPort: row.smtp_port ? Number(row.smtp_port) : DEFAULT_SETTINGS.smtpPort,
    smtpUser: row.smtp_user || "",
    smtpPass: row.smtp_pass || "",
    senderName: row.sender_name || DEFAULT_SETTINGS.senderName,
    tier1MaxAmount: row.tier1_max_amount !== null && row.tier1_max_amount !== undefined ? Number(row.tier1_max_amount) : DEFAULT_SETTINGS.tier1MaxAmount,
    tier1DeliveryFee: row.tier1_delivery_fee !== null && row.tier1_delivery_fee !== undefined ? Number(row.tier1_delivery_fee) : DEFAULT_SETTINGS.tier1DeliveryFee,
    tier2MaxAmount: row.tier2_max_amount !== null && row.tier2_max_amount !== undefined ? Number(row.tier2_max_amount) : DEFAULT_SETTINGS.tier2MaxAmount,
    tier2DeliveryFee: row.tier2_delivery_fee !== null && row.tier2_delivery_fee !== undefined ? Number(row.tier2_delivery_fee) : DEFAULT_SETTINGS.tier2DeliveryFee,
    freeShippingMinAmount: row.free_shipping_min_amount !== null && row.free_shipping_min_amount !== undefined ? Number(row.free_shipping_min_amount) : DEFAULT_SETTINGS.freeShippingMinAmount,
    tier3DeliveryFee: row.tier3_delivery_fee !== null && row.tier3_delivery_fee !== undefined ? Number(row.tier3_delivery_fee) : DEFAULT_SETTINGS.tier3DeliveryFee,
  };
}

export async function getStoreSettingsFromDb(): Promise<StoreSettings> {
  const fallback = getStoreSettings();
  try {
    const pool = getDbPool();
    if (pool) {
      // 1. Try to ensure shipping_settings table exists
      await pool.query(`
        CREATE TABLE IF NOT EXISTS shipping_settings (
          id INT PRIMARY KEY DEFAULT 1,
          tier1_max_amount INT DEFAULT 499,
          tier1_delivery_fee INT DEFAULT 40,
          tier2_max_amount INT DEFAULT 998,
          tier2_delivery_fee INT DEFAULT 25,
          free_shipping_min_amount INT DEFAULT 999,
          tier3_delivery_fee INT DEFAULT 0,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tier3_delivery_fee INT DEFAULT 0;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tn_up_to_4_fee INT DEFAULT 50;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tn_above_4_fee INT DEFAULT 100;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tn_delivery_days TEXT DEFAULT '2 to 3 days';
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS other_states_fee INT DEFAULT 100;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS other_states_courier TEXT DEFAULT 'India Post';
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS other_states_delivery_days TEXT DEFAULT '5 to 7 days';
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS free_shipping_min_hijabs INT DEFAULT 10;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS handbag_weight_units INT DEFAULT 4;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS promo_free_shipping_enabled BOOLEAN DEFAULT FALSE;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS promo_free_shipping_min_amount INT DEFAULT 400;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS promo_free_shipping_end_date TEXT DEFAULT '';
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS promo_free_shipping_banner_enabled BOOLEAN DEFAULT TRUE;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS promo_free_shipping_banner_text TEXT DEFAULT 'Limited-Time Offer: FREE Shipping on all orders ₹400 & above!';
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tn_tier1_max_hijabs INT DEFAULT 3;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tn_tier1_fee INT DEFAULT 50;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tn_tier2_max_hijabs INT DEFAULT 6;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tn_tier2_fee INT DEFAULT 100;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tn_tier3_fee INT DEFAULT 150;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS other_tier1_max_hijabs INT DEFAULT 3;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS other_tier1_fee INT DEFAULT 80;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS other_tier2_max_hijabs INT DEFAULT 6;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS other_tier2_fee INT DEFAULT 150;
        ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS other_tier3_fee INT DEFAULT 150;
      `).catch(() => {});

      // Try ALTER TABLE if current user is owner (fails gracefully if not owner)
      await pool.query(`
        ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS tier1_max_amount INT DEFAULT 499;
        ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS tier1_delivery_fee INT DEFAULT 40;
        ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS tier2_max_amount INT DEFAULT 998;
        ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS tier2_delivery_fee INT DEFAULT 25;
        ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS free_shipping_min_amount INT DEFAULT 999;
        ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS tier3_delivery_fee INT DEFAULT 0;
      `).catch(() => {});

      const res = await pool.query("SELECT * FROM store_settings WHERE id = 1 LIMIT 1");
      let baseSettings = fallback;

      if (res.rows.length > 0) {
        baseSettings = mapDbRowToStoreSettings(res.rows[0]);
      }

      // Check if shipping_settings table has overrides
      try {
        const shipRes = await pool.query("SELECT * FROM shipping_settings WHERE id = 1 LIMIT 1");
        if (shipRes.rows.length > 0) {
          const sRow = shipRes.rows[0];
          baseSettings.tier1MaxAmount = Number(sRow.tier1_max_amount ?? baseSettings.tier1MaxAmount);
          baseSettings.tier1DeliveryFee = Number(sRow.tier1_delivery_fee ?? baseSettings.tier1DeliveryFee);
          baseSettings.tier2MaxAmount = Number(sRow.tier2_max_amount ?? baseSettings.tier2MaxAmount);
          baseSettings.tier2DeliveryFee = Number(sRow.tier2_delivery_fee ?? baseSettings.tier2DeliveryFee);
          baseSettings.freeShippingMinAmount = Number(sRow.free_shipping_min_amount ?? baseSettings.freeShippingMinAmount);
          baseSettings.tier3DeliveryFee = Number(sRow.tier3_delivery_fee ?? baseSettings.tier3DeliveryFee ?? 0);
          baseSettings.tnUpTo4Fee = Number(sRow.tn_up_to_4_fee ?? baseSettings.tnUpTo4Fee ?? 50);
          baseSettings.tnAbove4Fee = Number(sRow.tn_above_4_fee ?? baseSettings.tnAbove4Fee ?? 100);
          baseSettings.tnDeliveryDays = sRow.tn_delivery_days || baseSettings.tnDeliveryDays || "2 to 3 days";
          baseSettings.otherStatesFee = Number(sRow.other_states_fee ?? baseSettings.otherStatesFee ?? 100);
          baseSettings.otherStatesCourier = sRow.other_states_courier || baseSettings.otherStatesCourier || "India Post";
          baseSettings.otherStatesDeliveryDays = sRow.other_states_delivery_days || baseSettings.otherStatesDeliveryDays || "5 to 7 days";
          baseSettings.freeShippingMinHijabs = Number(sRow.free_shipping_min_hijabs ?? baseSettings.freeShippingMinHijabs ?? 10);
          baseSettings.handbagWeightUnits = Number(sRow.handbag_weight_units ?? baseSettings.handbagWeightUnits ?? 4);
          baseSettings.promoFreeShippingEnabled = sRow.promo_free_shipping_enabled !== null && sRow.promo_free_shipping_enabled !== undefined ? Boolean(sRow.promo_free_shipping_enabled) : Boolean(baseSettings.promoFreeShippingEnabled);
          baseSettings.promoFreeShippingMinAmount = Number(sRow.promo_free_shipping_min_amount ?? baseSettings.promoFreeShippingMinAmount ?? 400);
          baseSettings.promoFreeShippingEndDate = sRow.promo_free_shipping_end_date !== null && sRow.promo_free_shipping_end_date !== undefined ? String(sRow.promo_free_shipping_end_date) : (baseSettings.promoFreeShippingEndDate || "");
          baseSettings.promoFreeShippingBannerEnabled = sRow.promo_free_shipping_banner_enabled !== null && sRow.promo_free_shipping_banner_enabled !== undefined ? Boolean(sRow.promo_free_shipping_banner_enabled) : (baseSettings.promoFreeShippingBannerEnabled ?? true);
          baseSettings.promoFreeShippingBannerText = sRow.promo_free_shipping_banner_text !== null && sRow.promo_free_shipping_banner_text !== undefined ? String(sRow.promo_free_shipping_banner_text) : (baseSettings.promoFreeShippingBannerText || "");
          baseSettings.tnTier1MaxHijabs = Number(sRow.tn_tier1_max_hijabs ?? baseSettings.tnTier1MaxHijabs ?? 3);
          baseSettings.tnTier1Fee = Number(sRow.tn_tier1_fee ?? baseSettings.tnTier1Fee ?? 50);
          baseSettings.tnTier2MaxHijabs = Number(sRow.tn_tier2_max_hijabs ?? baseSettings.tnTier2MaxHijabs ?? 6);
          baseSettings.tnTier2Fee = Number(sRow.tn_tier2_fee ?? baseSettings.tnTier2Fee ?? 100);
          baseSettings.tnTier3Fee = Number(sRow.tn_tier3_fee ?? baseSettings.tnTier3Fee ?? 150);
          baseSettings.otherTier1MaxHijabs = Number(sRow.other_tier1_max_hijabs ?? baseSettings.otherTier1MaxHijabs ?? 3);
          baseSettings.otherTier1Fee = Number(sRow.other_tier1_fee ?? baseSettings.otherTier1Fee ?? 80);
          baseSettings.otherTier2MaxHijabs = Number(sRow.other_tier2_max_hijabs ?? baseSettings.otherTier2MaxHijabs ?? 6);
          baseSettings.otherTier2Fee = Number(sRow.other_tier2_fee ?? baseSettings.otherTier2Fee ?? 150);
          baseSettings.otherTier3Fee = Number(sRow.other_tier3_fee ?? baseSettings.otherTier3Fee ?? 150);
        }
      } catch {}

      return baseSettings;
    }
  } catch (err: any) {
    console.error("store-settings getStoreSettingsFromDb error:", err.message);
  }
  return fallback;
}

export async function updateStoreSettingsInDb(updates: Partial<StoreSettings>): Promise<StoreSettings> {
  const current = await getStoreSettingsFromDb();
  const s: StoreSettings = { ...current, ...updates };

  // Always update JSON file synchronously
  updateStoreSettings(s);

  try {
    const pool = getDbPool();
    if (pool) {
      // 1. Always save shipping tiers into shipping_settings (owned by current user)
      try {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS shipping_settings (
            id INT PRIMARY KEY DEFAULT 1,
            tier1_max_amount INT DEFAULT 499,
            tier1_delivery_fee INT DEFAULT 40,
            tier2_max_amount INT DEFAULT 998,
            tier2_delivery_fee INT DEFAULT 25,
            free_shipping_min_amount INT DEFAULT 999,
            tier3_delivery_fee INT DEFAULT 0,
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
          );
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tier3_delivery_fee INT DEFAULT 0;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tn_up_to_4_fee INT DEFAULT 50;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tn_above_4_fee INT DEFAULT 100;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tn_delivery_days TEXT DEFAULT '2 to 3 days';
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS other_states_fee INT DEFAULT 100;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS other_states_courier TEXT DEFAULT 'India Post';
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS other_states_delivery_days TEXT DEFAULT '5 to 7 days';
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS free_shipping_min_hijabs INT DEFAULT 10;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS handbag_weight_units INT DEFAULT 4;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS promo_free_shipping_enabled BOOLEAN DEFAULT FALSE;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS promo_free_shipping_min_amount INT DEFAULT 400;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS promo_free_shipping_end_date TEXT DEFAULT '';
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS promo_free_shipping_banner_enabled BOOLEAN DEFAULT TRUE;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS promo_free_shipping_banner_text TEXT DEFAULT 'Limited-Time Offer: FREE Shipping on all orders ₹400 & above!';
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tn_tier1_max_hijabs INT DEFAULT 3;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tn_tier1_fee INT DEFAULT 50;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tn_tier2_max_hijabs INT DEFAULT 6;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tn_tier2_fee INT DEFAULT 100;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS tn_tier3_fee INT DEFAULT 150;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS other_tier1_max_hijabs INT DEFAULT 3;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS other_tier1_fee INT DEFAULT 80;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS other_tier2_max_hijabs INT DEFAULT 6;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS other_tier2_fee INT DEFAULT 150;
          ALTER TABLE shipping_settings ADD COLUMN IF NOT EXISTS other_tier3_fee INT DEFAULT 150;
        `);
        await pool.query(`
          INSERT INTO shipping_settings (
            id, tier1_max_amount, tier1_delivery_fee, tier2_max_amount, tier2_delivery_fee,
            free_shipping_min_amount, tier3_delivery_fee,
            tn_up_to_4_fee, tn_above_4_fee, tn_delivery_days,
            other_states_fee, other_states_courier, other_states_delivery_days,
            free_shipping_min_hijabs, handbag_weight_units,
            promo_free_shipping_enabled, promo_free_shipping_min_amount, promo_free_shipping_end_date,
            promo_free_shipping_banner_enabled, promo_free_shipping_banner_text,
            tn_tier1_max_hijabs, tn_tier1_fee, tn_tier2_max_hijabs, tn_tier2_fee, tn_tier3_fee,
            other_tier1_max_hijabs, other_tier1_fee, other_tier2_max_hijabs, other_tier2_fee, other_tier3_fee,
            updated_at
          )
          VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, CURRENT_TIMESTAMP)
          ON CONFLICT (id) DO UPDATE SET
            tier1_max_amount = EXCLUDED.tier1_max_amount,
            tier1_delivery_fee = EXCLUDED.tier1_delivery_fee,
            tier2_max_amount = EXCLUDED.tier2_max_amount,
            tier2_delivery_fee = EXCLUDED.tier2_delivery_fee,
            free_shipping_min_amount = EXCLUDED.free_shipping_min_amount,
            tier3_delivery_fee = EXCLUDED.tier3_delivery_fee,
            tn_up_to_4_fee = EXCLUDED.tn_up_to_4_fee,
            tn_above_4_fee = EXCLUDED.tn_above_4_fee,
            tn_delivery_days = EXCLUDED.tn_delivery_days,
            other_states_fee = EXCLUDED.other_states_fee,
            other_states_courier = EXCLUDED.other_states_courier,
            other_states_delivery_days = EXCLUDED.other_states_delivery_days,
            free_shipping_min_hijabs = EXCLUDED.free_shipping_min_hijabs,
            handbag_weight_units = EXCLUDED.handbag_weight_units,
            promo_free_shipping_enabled = EXCLUDED.promo_free_shipping_enabled,
            promo_free_shipping_min_amount = EXCLUDED.promo_free_shipping_min_amount,
            promo_free_shipping_end_date = EXCLUDED.promo_free_shipping_end_date,
            promo_free_shipping_banner_enabled = EXCLUDED.promo_free_shipping_banner_enabled,
            promo_free_shipping_banner_text = EXCLUDED.promo_free_shipping_banner_text,
            tn_tier1_max_hijabs = EXCLUDED.tn_tier1_max_hijabs,
            tn_tier1_fee = EXCLUDED.tn_tier1_fee,
            tn_tier2_max_hijabs = EXCLUDED.tn_tier2_max_hijabs,
            tn_tier2_fee = EXCLUDED.tn_tier2_fee,
            tn_tier3_fee = EXCLUDED.tn_tier3_fee,
            other_tier1_max_hijabs = EXCLUDED.other_tier1_max_hijabs,
            other_tier1_fee = EXCLUDED.other_tier1_fee,
            other_tier2_max_hijabs = EXCLUDED.other_tier2_max_hijabs,
            other_tier2_fee = EXCLUDED.other_tier2_fee,
            other_tier3_fee = EXCLUDED.other_tier3_fee,
            updated_at = CURRENT_TIMESTAMP;
        `, [
          s.tier1MaxAmount ?? 499,
          s.tier1DeliveryFee ?? 40,
          s.tier2MaxAmount ?? 998,
          s.tier2DeliveryFee ?? 25,
          s.freeShippingMinAmount ?? 999,
          s.tier3DeliveryFee ?? 0,
          s.tnTier1Fee ?? s.tnUpTo4Fee ?? 50,
          s.tnTier2Fee ?? s.tnAbove4Fee ?? 100,
          s.tnDeliveryDays || "2 to 3 days",
          s.otherTier1Fee ?? s.otherStatesFee ?? 80,
          s.otherStatesCourier || "India Post",
          s.otherStatesDeliveryDays || "5 to 7 days",
          s.freeShippingMinHijabs ?? 10,
          s.handbagWeightUnits ?? 3,
          Boolean(s.promoFreeShippingEnabled),
          s.promoFreeShippingMinAmount ?? 400,
          s.promoFreeShippingEndDate || "",
          s.promoFreeShippingBannerEnabled ?? true,
          s.promoFreeShippingBannerText ?? "",
          s.tnTier1MaxHijabs ?? 3,
          s.tnTier1Fee ?? 50,
          s.tnTier2MaxHijabs ?? 6,
          s.tnTier2Fee ?? 100,
          s.tnTier3Fee ?? 150,
          s.otherTier1MaxHijabs ?? 3,
          s.otherTier1Fee ?? 80,
          s.otherTier2MaxHijabs ?? 6,
          s.otherTier2Fee ?? 150,
          s.otherTier3Fee ?? 150,
        ]);
      } catch (shipErr: any) {
        console.error("shipping_settings save error:", shipErr.message);
      }

      // 2. Check if store_settings has tier1_max_amount column
      let hasTierColumns = false;
      try {
        const colCheck = await pool.query(
          "SELECT column_name FROM information_schema.columns WHERE table_name = 'store_settings' AND column_name = 'tier1_max_amount' LIMIT 1"
        );
        hasTierColumns = colCheck.rows.length > 0;
      } catch {}

      if (hasTierColumns) {
        // Full update including tier columns
        await pool.query(`
          INSERT INTO store_settings (id, store_name, store_email, store_phone, store_address, shop_timings, smtp_host, smtp_port, smtp_user, smtp_pass, sender_name, tier1_max_amount, tier1_delivery_fee, tier2_max_amount, tier2_delivery_fee, free_shipping_min_amount, tier3_delivery_fee, updated_at)
          VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, CURRENT_TIMESTAMP)
          ON CONFLICT (id) DO UPDATE SET
            store_name = EXCLUDED.store_name,
            store_email = EXCLUDED.store_email,
            store_phone = EXCLUDED.store_phone,
            store_address = EXCLUDED.store_address,
            shop_timings = EXCLUDED.shop_timings,
            smtp_host = EXCLUDED.smtp_host,
            smtp_port = EXCLUDED.smtp_port,
            smtp_user = EXCLUDED.smtp_user,
            smtp_pass = EXCLUDED.smtp_pass,
            sender_name = EXCLUDED.sender_name,
            tier1_max_amount = EXCLUDED.tier1_max_amount,
            tier1_delivery_fee = EXCLUDED.tier1_delivery_fee,
            tier2_max_amount = EXCLUDED.tier2_max_amount,
            tier2_delivery_fee = EXCLUDED.tier2_delivery_fee,
            free_shipping_min_amount = EXCLUDED.free_shipping_min_amount,
            tier3_delivery_fee = EXCLUDED.tier3_delivery_fee,
            updated_at = CURRENT_TIMESTAMP;
        `, [
          s.storeName,
          s.storeEmail,
          s.storePhone,
          s.storeAddress,
          s.shopTimings,
          s.smtpHost || "smtp.gmail.com",
          s.smtpPort || 465,
          s.smtpUser || null,
          s.smtpPass || null,
          s.senderName || "Zuhi Hijabs",
          s.tier1MaxAmount ?? 499,
          s.tier1DeliveryFee ?? 40,
          s.tier2MaxAmount ?? 998,
          s.tier2DeliveryFee ?? 25,
          s.freeShippingMinAmount ?? 999,
          s.tier3DeliveryFee ?? 0,
        ]);
      } else {
        // Safe update with only the standard columns guaranteed to exist
        await pool.query(`
          INSERT INTO store_settings (id, store_name, store_email, store_phone, store_address, shop_timings, smtp_host, smtp_port, smtp_user, smtp_pass, sender_name, updated_at)
          VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP)
          ON CONFLICT (id) DO UPDATE SET
            store_name = EXCLUDED.store_name,
            store_email = EXCLUDED.store_email,
            store_phone = EXCLUDED.store_phone,
            store_address = EXCLUDED.store_address,
            shop_timings = EXCLUDED.shop_timings,
            smtp_host = EXCLUDED.smtp_host,
            smtp_port = EXCLUDED.smtp_port,
            smtp_user = EXCLUDED.smtp_user,
            smtp_pass = EXCLUDED.smtp_pass,
            sender_name = EXCLUDED.sender_name,
            updated_at = CURRENT_TIMESTAMP;
        `, [
          s.storeName,
          s.storeEmail,
          s.storePhone,
          s.storeAddress,
          s.shopTimings,
          s.smtpHost || "smtp.gmail.com",
          s.smtpPort || 465,
          s.smtpUser || null,
          s.smtpPass || null,
          s.senderName || "Zuhi Hijabs",
        ]);
      }

      return s;
    }
  } catch (err: any) {
    console.error("store-settings updateStoreSettingsInDb error:", err.message);
  }

  return s;
}

// ================= Legacy File Helpers (Fallback Only) =================
export function getStoreSettings(): StoreSettings {
  try {
    if (!fs.existsSync(SETTINGS_FILE)) {
      return DEFAULT_SETTINGS;
    }
    const raw = fs.readFileSync(SETTINGS_FILE, "utf-8");
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch (error) {
    console.error("Failed to read store settings:", error);
    return DEFAULT_SETTINGS;
  }
}

export function updateStoreSettings(updates: Partial<StoreSettings>): StoreSettings {
  try {
    const current = getStoreSettings();
    const updated: StoreSettings = { ...current, ...updates };
    const dir = path.dirname(SETTINGS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(updated, null, 2), "utf-8");
    return updated;
  } catch (error) {
    console.error("Failed to save store settings:", error);
    return getStoreSettings();
  }
}
