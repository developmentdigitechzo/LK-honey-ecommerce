#!/usr/bin/env node
/**
 * Demo data for a client walkthrough, so the admin dashboard is not empty.
 *
 *   npm run db:seed-demo    -> removes old demo rows, then inserts a fresh set (idempotent: same result every run,
 *                              dates are relative to today)
 *   npm run db:purge-demo   -> removes every demo row and nothing else (run before the real launch)
 *
 * Needs a database (DATABASE_URL, the same one the app uses) on which `npm run db:setup` has run.
 *
 * What is created (all flagged, all fake):
 *   - ~32 orders over the last 30 days (ids "DEMO-0001"...), statuses Placed / Processing / Packed / Shipped /
 *     Delivered and 2 Cancelled. Line items use ONLY published products and pack prices already in the `products`
 *     table; packs without a price (Honey Mixed Nuts, enquiry only) are never used.
 *   - 14 customers ("<name> (Demo)", phones +91 90000 00101..., emails @example.com), 3 coupons (DEMO...),
 *     10 newsletter subscribers, 3 contact messages, WhatsApp contacts and automation-queue entries in simulation
 *     mode (terminal statuses only: simulated / skipped / cancelled, so the worker never picks them up).
 *   - NO reviews or ratings (never invented), NO admin account, NO product or price changes.
 *
 * How demo rows are recognised: SQL rows have is_demo = TRUE and an id prefix (DEMO-, demo-cust-, demo-coupon-,
 * demo-sub-, demo-msg-); lk_kv documents have data.demo = true. The app exposes this as `demo: true` on mapped
 * objects, and demo orders never count towards the storefront "most ordered" label.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { sslFor } from "./db-setup.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const DEMO = {
  orderPrefix: "DEMO-",
  customerPrefix: "demo-cust-",
  couponPrefix: "demo-coupon-",
  subscriberPrefix: "demo-sub-",
  messagePrefix: "demo-msg-",
  kvPrefix: "demo-",
};

/* ------------------------------------------------------------------ helpers */

/** Small deterministic PRNG, so every seed run produces the same data (relative to today). */
export function rng(seed = 20261216) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n, w = 2) => String(n).padStart(w, "0");
const DAY = 86_400_000;
const inr = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
const fmtShort = (d) => new Date(d).toLocaleDateString("en-US", { timeZone: "Asia/Kolkata", month: "short", day: "numeric", year: "numeric" });

/** Purchasable packs from the product rows: published products, packs with a real price > 0 only. */
export function purchasablePacks(productRows) {
  const packs = [];
  for (const p of productRows) {
    if (String(p.status) !== "Published") continue;
    const variants = Array.isArray(p.variants) ? p.variants : [];
    for (const v of variants) {
      const price = Number(v?.price);
      if (!Number.isFinite(price) || price <= 0) continue;
      packs.push({ productId: String(p.id), name: String(p.name), size: String(v.size || p.weight || ""), sku: v.sku || null, price, image: p.image || null });
    }
  }
  return packs;
}

const FIRST = ["Priya", "Arun", "Lakshmi", "Karthik", "Divya", "Senthil", "Meena", "Rahul", "Anitha", "Vignesh", "Kavya", "Suresh", "Deepa", "Manoj"];
const PLACES = [
  ["Palayamkottai, Tirunelveli", "Tamil Nadu", "Tirunelveli", "627002"],
  ["KTC Nagar, Tirunelveli", "Tamil Nadu", "Tirunelveli", "627011"],
  ["Anna Nagar, Madurai", "Tamil Nadu", "Madurai", "625020"],
  ["Adyar, Chennai", "Tamil Nadu", "Chennai", "600020"],
  ["RS Puram, Coimbatore", "Tamil Nadu", "Coimbatore", "641002"],
  ["Thoothukudi", "Tamil Nadu", "Thoothukudi", "628001"],
  ["Nagercoil", "Tamil Nadu", "Kanyakumari", "629001"],
  ["Indiranagar, Bengaluru", "Karnataka", "Bengaluru", "560038"],
];

/** Builds the whole demo data set in memory (pure: no database access). */
export function buildDemoData(productRows, { now = Date.now(), storeName = "the store", siteUrl = "" } = {}) {
  const packs = purchasablePacks(productRows);
  if (!packs.length) throw new Error("No purchasable products with a price were found in the products table. Run `npm run db:setup` first.");
  const r = rng();
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const site = (siteUrl || "").replace(/\/+$/, "");

  // Customers
  const customers = FIRST.map((first, i) => {
    const n = 101 + i;
    const place = PLACES[i % PLACES.length];
    return {
      id: `${DEMO.customerPrefix}${pad(i + 1)}`,
      first,
      name: `${first} ${String.fromCharCode(65 + (i % 26))} (Demo)`,
      email: `${first.toLowerCase()}.demo${pad(i + 1)}@example.com`,
      phone: `+91 90000 00${n}`,
      waPhone: `9190000${String(n).padStart(5, "0")}`, // WhatsApp contact id format: 91 + 10 digits
      address: `No. ${10 + i}, Demo Street, ${place[0]}, ${place[1]} - ${place[3]}`,
      state: place[1],
      city: place[2],
      pincode: place[3],
      createdAt: now - (35 + Math.floor(r() * 25)) * DAY,
      orders: 0,
      spent: 0,
      lastOrderAt: 0,
    };
  });

  // Coupons (none is shown on the storefront)
  const coupons = [
    { id: `${DEMO.couponPrefix}1`, code: "DEMO10", description: "Demo coupon: 10% off orders from ₹999 (sample data)", type: "percentage", value: 10, min: 999, max: 200, status: "Inactive", usageLimit: 100, perCustomer: null, expiresAt: null },
    { id: `${DEMO.couponPrefix}2`, code: "DEMOWELCOME", description: "Demo coupon: ₹100 off a first order from ₹1,500 (sample data)", type: "fixed", value: 100, min: 1500, max: null, status: "Inactive", usageLimit: null, perCustomer: 1, expiresAt: null },
    { id: `${DEMO.couponPrefix}3`, code: "DEMOFESTIVE", description: "Demo coupon: ended festive offer (sample data)", type: "percentage", value: 15, min: 1200, max: 300, status: "Inactive", usageLimit: 50, perCustomer: null, expiresAt: new Date(now - 5 * DAY).toISOString() },
  ].map((c) => ({ ...c, used: 0 }));

  // Orders: oldest first, so older orders are further along
  const N = 32;
  const ages = Array.from({ length: N }, () => Math.floor(r() * 30 * 24 * 60) * 60_000).sort((a, b) => b - a); // ms ago, oldest first
  const statuses = [
    ...Array(5).fill("Delivered"), "Cancelled", ...Array(6).fill("Delivered"),
    ...Array(3).fill("Shipped"), "Cancelled", ...Array(3).fill("Shipped"),
    ...Array(4).fill("Packed"), ...Array(4).fill("Processing"), ...Array(5).fill("Placed"),
  ];
  const orders = [];
  const redemptions = [];
  for (let i = 0; i < N; i++) {
    const createdAt = now - ages[i] - 30 * 60_000; // at least 30 minutes old
    const status = statuses[i];
    const cust = customers[i < customers.length - 2 ? i % (customers.length - 2) : Math.floor(r() * (customers.length - 2))]; // last 2 customers never order
    const lines = [];
    const lineCount = 1 + Math.floor(r() * 3);
    for (let k = 0; k < lineCount; k++) {
      const pk = pick(packs);
      const existing = lines.find((l) => l.productId === pk.productId && l.size === pk.size);
      if (existing) existing.quantity += 1;
      else lines.push({ ...pk, quantity: r() < 0.2 ? 2 : 1 });
    }
    const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
    let coupon = null;
    let discount = 0;
    if (i % 6 === 2 && subtotal >= coupons[0].min) coupon = coupons[0];
    else if (i % 11 === 4 && subtotal >= coupons[1].min) coupon = coupons[1];
    if (coupon) {
      discount = coupon.type === "percentage" ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
      if (coupon.max) discount = Math.min(discount, coupon.max);
      coupon.used += 1;
    }
    const online = r() < 0.6;
    const paymentMethod = online ? "Online (Razorpay)" : "Cash on Delivery";
    let paymentStatus = online ? "Paid" : status === "Delivered" ? "Paid" : "Pending";
    if (status === "Cancelled") paymentStatus = online ? "Refunded" : "Pending";
    const id = `${DEMO.orderPrefix}${pad(i + 1, 4)}`;
    const shipped = status === "Shipped" || status === "Delivered";
    const order = {
      id,
      customer: cust,
      createdAt,
      status,
      paymentMethod,
      paymentStatus,
      lines,
      subtotal,
      discount,
      deliveryCharge: 0, // delivery charges are not configured yet (shipping mode "pending")
      total: subtotal - discount,
      couponCode: coupon?.code || null,
      trackingCourier: shipped ? "Demo Courier" : null,
      trackingId: shipped ? `DEMO-TRK-${pad(i + 1, 4)}` : null,
    };
    orders.push(order);
    if (coupon) redemptions.push({ orderId: id, code: coupon.code, phoneKey: cust.phone.replace(/\D/g, "").slice(-10), email: cust.email });
    if (status !== "Cancelled") {
      cust.orders += 1;
      cust.spent += order.total;
      cust.lastOrderAt = Math.max(cust.lastOrderAt, createdAt);
    }
  }
  for (const c of customers) c.status = c.orders === 0 ? "New" : c.spent >= 5000 ? "VIP" : "Active";

  // WhatsApp automation queue, simulation mode only (terminal statuses: the worker never touches these)
  const queue = [];
  const qItem = (o, ruleId, ruleName, templateKey, trigger, at, text, status = "simulated", reason) => {
    queue.push({
      id: `${DEMO.kvPrefix}q-${o.id.toLowerCase()}-${templateKey}`,
      demo: true,
      ruleId,
      ruleName,
      templateKey,
      language: "en",
      phone: o.customer.waPhone,
      vars: { name: o.customer.first, order_id: o.id, total: inr(o.total) },
      refId: o.id,
      trigger,
      status,
      ...(reason ? { reason } : {}),
      dueAt: new Date(at).toISOString(),
      createdAt: new Date(at).toISOString(),
      ...(status === "simulated" ? { sentAt: new Date(at + 60_000).toISOString() } : {}),
      attempts: status === "simulated" ? 1 : 0,
      reschedules: 0,
      dryRun: true,
      channel: "whatsapp",
      rendered: { text },
    });
  };
  const track = site ? ` Track it: ${site}/track-order` : "";
  for (const o of orders) {
    const hi = `Hi ${o.customer.first},`;
    qItem(o, "r_order_confirmation", "Order confirmation", "order_confirmation", "order_placed", o.createdAt + 60_000,
      `${hi} thank you for your order ${o.id} with ${storeName}. Total: ${inr(o.total)}.${track} (Demo: simulated, not sent)`);
    if (o.status === "Packed" || o.status === "Shipped" || o.status === "Delivered") {
      qItem(o, "r_order_packed", "Order packed", "order_packed", "order_packed", o.createdAt + 0.8 * DAY,
        `${hi} your order ${o.id} is packed and will ship soon. (Demo: simulated, not sent)`);
    }
    if (o.status === "Shipped" || o.status === "Delivered") {
      qItem(o, "r_order_shipped", "Order shipped", "order_shipped", "order_shipped", o.createdAt + 1.2 * DAY,
        `${hi} your order ${o.id} has shipped with ${o.trackingCourier}, tracking number ${o.trackingId}.${track} (Demo: simulated, not sent)`);
    }
    if (o.status === "Delivered") {
      qItem(o, "r_order_delivered", "Order delivered", "order_delivered", "order_delivered", o.createdAt + 4 * DAY,
        `${hi} your order ${o.id} has been delivered. Reply here if anything is not right. (Demo: simulated, not sent)`);
    }
    if (o.status === "Cancelled") {
      qItem(o, "r_order_shipped", "Order shipped", "order_shipped", "order_shipped", o.createdAt + 1.2 * DAY,
        `${hi} your order ${o.id} has shipped. (Demo)`, "cancelled", "Order was cancelled");
    }
  }
  // two skipped examples so the queue shows more than one outcome
  for (const o of [orders[3], orders[9]]) {
    const q = o && queue.find((x) => x.refId === o.id && x.templateKey === "order_packed");
    if (q) Object.assign(q, { status: "skipped", reason: "No WhatsApp opt-in (demo)", sentAt: undefined, attempts: 0 });
  }

  const contacts = customers.map((c) => ({
    id: c.waPhone,
    phone: c.waPhone,
    name: c.name,
    email: c.email,
    optIn: c.orders > 0,
    optInStatus: c.orders > 0 ? "confirmed" : "unconfirmed",
    optInSource: "demo",
    optInAt: new Date(c.createdAt).toISOString(),
    ...(c.lastOrderAt ? { lastOrderAt: new Date(c.lastOrderAt).toISOString() } : {}),
    orderCount: c.orders,
    totalSpent: c.spent,
    demo: true,
  }));

  const subscribers = Array.from({ length: 10 }, (_, i) => ({
    id: `${DEMO.subscriberPrefix}${pad(i + 1)}`,
    email: `subscriber${pad(i + 1)}.demo@example.com`,
    source: ["footer", "popup", "checkout", "home"][i % 4],
    status: i === 7 ? "Unsubscribed" : "Active",
    at: now - (i * 3 + 1) * DAY,
  }));

  const messages = [
    { id: `${DEMO.messagePrefix}1`, name: customers[2].name, email: customers[2].email, phone: customers[2].phone, topic: "Product enquiry", message: "Hello, when will Honey Mixed Nuts be available and what is the price? (demo message)", status: "New", at: now - 2 * DAY },
    { id: `${DEMO.messagePrefix}2`, name: customers[5].name, email: customers[5].email, phone: customers[5].phone, topic: "Bulk order", message: "We would like 20 jars for a family function next month. Can you share bulk pricing? (demo message)", status: "Read", at: now - 6 * DAY },
    { id: `${DEMO.messagePrefix}3`, name: customers[9].name, email: customers[9].email, phone: customers[9].phone, topic: "Delivery", message: "Do you deliver to Bengaluru? (demo message)", status: "Replied", at: now - 11 * DAY },
  ];

  return { customers, coupons, orders, redemptions, queue, contacts, subscribers, messages };
}

/* ----------------------------------------------------------------- database */

export const PURGE_SQL = `
DELETE FROM coupon_redemptions WHERE order_id LIKE 'DEMO-%';
DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE is_demo OR id LIKE 'DEMO-%');
DELETE FROM orders WHERE is_demo OR id LIKE 'DEMO-%';
DELETE FROM customers WHERE is_demo OR id LIKE 'demo-cust-%';
DELETE FROM coupons WHERE is_demo OR id LIKE 'demo-coupon-%';
DELETE FROM subscribers WHERE is_demo OR id LIKE 'demo-sub-%';
DELETE FROM contact_messages WHERE is_demo OR id LIKE 'demo-msg-%';
DELETE FROM lk_kv WHERE data->>'demo' = 'true' OR id LIKE 'demo-%';`;

const COUNT_SQL = `SELECT
  (SELECT COUNT(*) FROM orders WHERE is_demo)::int AS orders,
  (SELECT COUNT(*) FROM customers WHERE is_demo)::int AS customers,
  (SELECT COUNT(*) FROM coupons WHERE is_demo)::int AS coupons,
  (SELECT COUNT(*) FROM subscribers WHERE is_demo)::int AS subscribers,
  (SELECT COUNT(*) FROM contact_messages WHERE is_demo)::int AS messages,
  (SELECT COUNT(*) FROM lk_kv WHERE data->>'demo' = 'true')::int AS kv`;

function dbConfig(env = process.env) {
  const url = env.DATABASE_URL || env.POSTGRES_URL || env.SUPABASE_DB_URL;
  const ssl = sslFor(url, env);
  if (url) return { connectionString: url, ssl };
  if (env.DB_PASSWORD)
    return { host: env.DB_HOST || "127.0.0.1", port: Number(env.DB_PORT || 5432), database: env.DB_NAME || "lk_honey", user: env.DB_USER || "lk_honey", password: env.DB_PASSWORD, ssl };
  return null;
}

async function ensureSchema(client) {
  const { rows } = await client.query(
    "SELECT to_regclass('public.orders') IS NOT NULL AS o, to_regclass('public.lk_kv') IS NOT NULL AS k, to_regclass('public.products') IS NOT NULL AS p"
  );
  if (!rows[0].o || !rows[0].k || !rows[0].p) throw new Error("Tables are missing. Run `npm run db:setup` first.");
  // The demo flag columns (idempotent; same file db:setup applies)
  await client.query(fs.readFileSync(path.join(root, "db", "migrations", "001_demo_flag.sql"), "utf8"));
}

export async function purgeDemo(client) {
  await ensureSchema(client);
  const before = (await client.query(COUNT_SQL)).rows[0];
  await client.query(`BEGIN; ${PURGE_SQL} COMMIT;`);
  return before;
}

export async function seedDemo(client, opts = {}) {
  await ensureSchema(client);
  const products = (await client.query("SELECT id, name, weight, image, status, variants FROM products")).rows;
  let storeName = "the store";
  try {
    storeName = JSON.parse(fs.readFileSync(path.join(root, "src", "data", "store-settings.json"), "utf8")).storeName || storeName;
  } catch {}
  const data = buildDemoData(products, { storeName, siteUrl: process.env.NEXT_PUBLIC_APP_URL || "", ...opts });

  await client.query("BEGIN");
  try {
    await client.query(PURGE_SQL);
    for (const c of data.customers) {
      await client.query(
        `INSERT INTO customers (id, name, email, phone, password, address, orders_count, total_spent, status, joined_date, created_at, updated_at, is_demo)
         VALUES ($1,$2,$3,$4,NULL,$5,$6,$7,$8,$9,to_timestamp($10/1000.0),NOW(),TRUE)`,
        [c.id, c.name, c.email, c.phone, c.address, c.orders, c.spent, c.status, fmtShort(c.createdAt), c.createdAt]
      );
    }
    for (const c of data.coupons) {
      await client.query(
        `INSERT INTO coupons (id, code, description, discount_type, discount_value, min_order_value, max_discount, expires_at, status,
           usage_limit, per_customer_limit, used_count, show_on_site, created_at, updated_at, is_demo)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,FALSE,NOW() - INTERVAL '40 days',NOW(),TRUE)`,
        [c.id, c.code, c.description, c.type, c.value, c.min, c.max, c.expiresAt, c.status, c.usageLimit, c.perCustomer, c.used]
      );
    }
    for (const o of data.orders) {
      const c = o.customer;
      await client.query(
        `INSERT INTO orders (id, customer_name, customer_email, customer_phone, shipping_address, shipping_state, shipping_city, shipping_pincode,
           subtotal, delivery_charge, discount, total_amount, payment_method, payment_status, order_status, notes, coupon_code,
           tracking_id, tracking_courier, order_date, customer_id, stock_deducted, created_at, updated_at, is_demo)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,FALSE,to_timestamp($22/1000.0),to_timestamp($22/1000.0),TRUE)`,
        [o.id, c.name, c.email, c.phone, c.address, c.state, c.city, c.pincode, o.subtotal, o.deliveryCharge, o.discount, o.total,
         o.paymentMethod, o.paymentStatus, o.status, "Demo order (sample data for the walkthrough). Not a real customer.", o.couponCode,
         o.trackingId, o.trackingCourier, fmtShort(o.createdAt), c.id, o.createdAt]
      );
      for (const l of o.lines) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, product_name, weight, sku, price, quantity, image) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [o.id, l.productId, l.name, l.size, l.sku, l.price, l.quantity, l.image]
        );
      }
    }
    for (const rd of data.redemptions) {
      await client.query(
        `INSERT INTO coupon_redemptions (order_id, code, customer_key, phone_key, email_key) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (order_id) DO NOTHING`,
        [rd.orderId, rd.code, `p:${rd.phoneKey}`, rd.phoneKey, rd.email]
      );
    }
    for (const s of data.subscribers) {
      await client.query(
        `INSERT INTO subscribers (id, email, source, status, subscribed_at, created_at, is_demo) VALUES ($1,$2,$3,$4,$5,to_timestamp($6/1000.0),TRUE)
         ON CONFLICT (email) DO NOTHING`,
        [s.id, s.email, s.source, s.status, new Date(s.at).toISOString(), s.at]
      );
    }
    for (const m of data.messages) {
      await client.query(
        `INSERT INTO contact_messages (id, name, email, phone, topic, message, date_formatted, status, created_at, is_demo)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,to_timestamp($9/1000.0),TRUE)`,
        [m.id, m.name, m.email, m.phone, m.topic, m.message, fmtShort(m.at), m.status, m.at]
      );
    }
    const kv = async (collection, doc) =>
      client.query(
        `INSERT INTO lk_kv (collection, id, data, updated_at) VALUES ($1,$2,$3,NOW())
         ON CONFLICT (collection, id) DO NOTHING`,
        [collection, doc.id, JSON.stringify(doc)]
      );
    for (const q of data.queue) await kv("wa_queue", JSON.parse(JSON.stringify(q)));
    for (const c of data.contacts) await kv("wa_contacts", c);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  }
  return (await client.query(COUNT_SQL)).rows[0];
}

/* --------------------------------------------------------------------- CLI */

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const cmd = process.argv[2];
  const config = dbConfig();
  if (cmd !== "seed" && cmd !== "purge") {
    console.error("Usage: node scripts/demo-data.mjs seed|purge   (npm run db:seed-demo / npm run db:purge-demo)");
    process.exit(2);
  }
  if (!config) {
    console.error("No database configured. Demo data needs DATABASE_URL (the same database the app uses). Run `npm run db:setup` first.");
    process.exit(1);
  }
  const client = new pg.Client(config);
  try {
    await client.connect();
    if (cmd === "purge") {
      const before = await purgeDemo(client);
      console.log(`Demo data removed: ${JSON.stringify(before)}. Real data was not touched.`);
    } else {
      const counts = await seedDemo(client);
      console.log(`Demo data ready: ${JSON.stringify(counts)}`);
      console.log("Remove it before launch with: npm run db:purge-demo");
    }
  } catch (err) {
    console.error(`Demo ${cmd} failed:`, err.message);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
}
