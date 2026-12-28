/**
 * Automations admin check (plain node + Playwright).
 *
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... BASE_URL=http://localhost:3213 VIEWPORTS=375 node tests/e2e/automations.spec.mjs
 *
 * Env:
 *   BASE_URL       default http://localhost:3213
 *   ADMIN_EMAIL    required (the server's ADMIN_EMAIL)
 *   ADMIN_PASSWORD required (the server's ADMIN_PASSWORD)
 *   SHOTS_DIR      where screenshots go (default test-results/automations)
 *   VIEWPORTS      comma list, default "375,1280" (run one at a time on a small machine)
 *
 * WARNING: it adds a test contact, a cart reminder and edits a flow + a message. Run it against a throw-away data
 * folder (LK_DATA_DIR) or a copy of the repo, never against real data. It puts the flow and message back at the end.
 *
 * Checks per viewport: Flows / Messages / Queue / Results tabs load; toggling a flow persists (API + reload);
 * the flow drawer saves; editing a message persists and the live preview and character count update; an unknown
 * {{variable}} is rejected; a queued reminder can be sent now, becomes "Simulated", shows its text and a wa.me link;
 * no horizontal overflow, no console errors, no hydration warnings.
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = (process.env.BASE_URL || "http://localhost:3213").replace(/\/$/, "");
const EMAIL = process.env.ADMIN_EMAIL;
const PASSWORD = process.env.ADMIN_PASSWORD;
const SHOTS = process.env.SHOTS_DIR || path.resolve("test-results/automations");
if (!EMAIL || !PASSWORD) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD (the same values the server was started with).");
  process.exit(2);
}
fs.mkdirSync(SHOTS, { recursive: true });

const failures = [];
const fail = (m) => { failures.push(m); console.log("  FAIL", m); };
const pass = (m) => console.log("  ok  ", m);
const check = (cond, m) => (cond ? pass(m) : fail(m));

const isResourceNoise = (text) => /^Failed to load resource/.test(text);
const isExpectedFailure = (url, status) =>
  (status === 404 && url.includes("/images/lk/")) || ((status === 400 || status === 404) && url.includes("/_next/image") && url.includes("%2Fimages%2Flk%2F"));

async function run(width) {
  console.log(`\n=== ${width}px ===`);
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 812 : 900 } });
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(180_000);
  page.setDefaultTimeout(60_000);
  const problems = [];
  page.on("console", (m) => {
    const t = m.text();
    if (/hydrat/i.test(t)) problems.push(`hydration: ${t.slice(0, 200)}`);
    else if (m.type() === "error" && !isResourceNoise(t)) problems.push(`console: ${t.slice(0, 200)} @ ${page.url()}`);
  });
  page.on("dialog", (d) => d.accept());
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message.slice(0, 200)} @ ${page.url()}`));
  page.on("response", (r) => {
    const u = r.url();
    if (r.status() >= 400 && u.startsWith(BASE) && !isExpectedFailure(u, r.status())) problems.push(`HTTP ${r.status()} ${u}`);
  });
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${name}-${width}.png`), fullPage: true });
  const overflow = async (label) => {
    const w = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(w <= 1, `${label}: no horizontal overflow (${w}px)`);
  };
  const settle = () => page.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => {});
  const api = async (url, body) => {
    const res = body ? await page.request.post(`${BASE}${url}`, { data: body }) : await page.request.get(`${BASE}${url}`);
    return res.json().catch(() => ({}));
  };
  const goTab = async (name) => {
    const value = { Messages: "templates", Queue: "queue", Results: "results", Flows: "flows" }[name];
    await page.locator(`[data-tab-value="${value}"]`).click();
    await settle();
  };

  // ---- sign in
  await page.goto(`${BASE}/admin/login`, { waitUntil: "domcontentloaded", timeout: 180_000 });
  const submit = page.locator("button[type=submit]");
  await submit.waitFor({ state: "visible", timeout: 120_000 });
  await page.waitForFunction(() => { const b = document.querySelector("button[type=submit]"); return b && !b.disabled && b.getAttribute("aria-disabled") !== "true"; }, null, { timeout: 120_000 });
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password").fill(PASSWORD);
  await submit.click();
  await page.waitForURL("**/admin/dashboard", { timeout: 120_000 });
  pass("signed in");

  // ---- test data: one opted-in customer with a reminder waiting
  const phone = `98${String(Date.now()).slice(-8)}`;
  const added = await api("/api/admin/whatsapp", { action: "add_contact", phone, name: "Test Priya", email: "priya.test@example.com", consentConfirmed: true });
  check(added.success === true, "test contact added (confirmed opt-in)");
  // promotional flows ship switched off: turn on the two cart flows for this run (restored at the end)
  const wasOn = {};
  for (const id of ["r_cart_1h", "r_cart_24h"]) {
    const ov = await api("/api/admin/automations?view=overview");
    wasOn[id] = ov.flows.find((f) => f.id === id).enabled;
    if (!wasOn[id]) await api("/api/admin/automations", { action: "toggle_flow", id, enabled: true });
  }
  // the reminder names the product from the CATALOGUE (the browser's text is never used), so use a real product
  const prods = await (await page.request.get(`${BASE}/api/products`)).json().catch(() => ({}));
  const list = Array.isArray(prods) ? prods : prods.products || prods.data || [];
  const product = list.find((p) => (!p.status || p.status === "Published") && p.price > 0) || list[0];
  check(!!product, "a catalogue product exists for the cart reminder");
  const cart = await page.request.post(`${BASE}/api/cart-capture`, { data: { phone, name: "Test Priya", items: [{ id: product.id, quantity: 1 }], optIn: true } });
  check((await cart.json()).scheduled >= 1, "abandoned-cart reminders scheduled");

  // ---- Flows tab
  await page.goto(`${BASE}/admin/automations`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Automations", level: 1 }).waitFor({ timeout: 180_000 });
  await settle();
  await page.getByText("Abandoned cart: 24 hours").first().waitFor();
  check(await page.getByText(/Test mode: nothing is sent to customers yet/).isVisible(), "test-mode banner shown while no keys exist");
  for (const g of ["Order updates", "Win back lost sales", "New sign-ups", "Repeat customers"]) check(await page.getByRole("heading", { name: g }).isVisible(), `group "${g}" shown`);
  await shot("flows");
  await overflow("Flows tab");

  // toggle a flow and check it persisted
  const card = page.getByTestId("flow-r_cart_24h");
  const sw = card.getByRole("switch");
  const before = await sw.isChecked();
  await sw.click();
  await page.waitForFunction(async (b) => (await (await fetch("/api/admin/automations?view=overview")).json()).flows.find((f) => f.id === "r_cart_24h").enabled !== b, before, { timeout: 30_000 });
  check(true, `toggling "Abandoned cart: 24 hours" saved on the server (${before ? "off" : "on"})`);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByText("Abandoned cart: 24 hours").first().waitFor();
  await settle();
  check((await page.getByTestId("flow-r_cart_24h").getByRole("switch").isChecked()) === !before, "the switch keeps its state after a reload");
  await page.getByTestId("flow-r_cart_24h").getByRole("switch").click(); // back to how it was
  await page.waitForFunction(async (b) => (await (await fetch("/api/admin/automations?view=overview")).json()).flows.find((f) => f.id === "r_cart_24h").enabled === b, before, { timeout: 30_000 });
  pass("switched back");

  // edit drawer: change the wait of the 5-day sign-up nudge to 6 days
  await page.getByTestId("flow-r_signup_5d").getByRole("button", { name: "Edit" }).click();
  const drawer = page.getByRole("dialog");
  await drawer.getByText("Edit: Signed up, no order: day 5").waitFor();
  await shot("flow-drawer");
  await overflow("flow drawer");
  await drawer.getByLabel("Wait", { exact: true }).fill("6");
  await drawer.getByRole("button", { name: "Save flow" }).click();
  await page.waitForFunction(async () => (await (await fetch("/api/admin/automations?view=overview")).json()).flows.find((f) => f.id === "r_signup_5d").delayMinutes === 6 * 1440, null, { timeout: 30_000 });
  check(true, "flow drawer saved the new wait (6 days) on the server");
  await page.getByRole("dialog").waitFor({ state: "detached", timeout: 15_000 }).catch(() => {});
  await api("/api/admin/automations", { action: "save_flow", flow: { id: "r_signup_5d", delayMinutes: 5 * 1440 } });

  // refill flow shows the pack lengths
  await page.getByTestId("flow-r_refill").getByRole("button", { name: "Edit" }).click();
  const refill = page.getByRole("dialog");
  await refill.getByText("How long does a pack typically last?").waitFor();
  check(await refill.getByLabel("500 g (days)", { exact: true }).isVisible(), "refill flow lists the 500 g pack");
  check((await refill.getByLabel("500 g (days)", { exact: true }).inputValue()) === "30", "500 g defaults to 30 days");
  check((await refill.getByLabel("1 kg (days)", { exact: true }).inputValue()) === "60", "1 kg defaults to 60 days");
  await shot("refill-drawer");
  await overflow("refill drawer");
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached", timeout: 15_000 }).catch(() => {});

  // ---- Messages tab: edit a template
  await goTab("Messages");
  await page.getByText("Abandoned cart", { exact: true }).first().waitFor();
  await shot("messages");
  await overflow("Messages tab");
  await page.getByText("Abandoned cart", { exact: true }).first().click();
  const ed = page.getByRole("dialog");
  const body = ed.getByLabel("Message", { exact: true });
  await body.waitFor();
  const original = await body.inputValue();
  const next = "Hi {{name}}, your {{product}} is waiting at {{store_name}}. Finish here: {{cart_link}} and we are happy to help on WhatsApp.";
  await body.fill(next);
  const preview = ed.getByTestId("preview-body");
  const previewText = await preview.innerText();
  check(/Hi Priya, your Eucalyptus Honey is waiting at LK Honey Products/.test(previewText), "live preview fills the sample data");
  check(/\d+ characters · about \d+ once filled in/.test(await ed.getByTestId("char-count").innerText()), "character count is shown");
  // unknown variable is rejected
  await body.fill(`${next} {{foo}}`);
  await ed.getByText(/Unknown variable.*\{\{foo\}\}/).first().waitFor();
  check(await ed.getByRole("button", { name: "Save message" }).getAttribute("aria-disabled") === "true", "save is blocked for an unknown variable");
  await shot("template-error");
  await body.fill(next);
  await ed.getByRole("button", { name: "Save message" }).click();
  await page.waitForFunction(async (n) => (await (await fetch("/api/admin/automations?view=overview")).json()).templates.find((t) => t.key === "abandoned_cart" && t.channel === "whatsapp" && t.language === "en").body === n, next, { timeout: 30_000 });
  check(true, "edited message saved on the server");
  await shot("template-editor");
  await overflow("template editor");
  await page.keyboard.press("Escape");
  await page.reload({ waitUntil: "domcontentloaded" });
  await settle();
  await goTab("Messages");
  await page.getByText("Abandoned cart", { exact: true }).first().click();
  check((await page.getByRole("dialog").getByLabel("Message", { exact: true }).inputValue()) === next, "edited message is still there after a reload");
  // put the original wording back
  await page.getByRole("dialog").getByLabel("Message", { exact: true }).fill(original);
  await page.getByRole("dialog").getByRole("button", { name: "Save message" }).click();
  await page.waitForFunction(async (n) => (await (await fetch("/api/admin/automations?view=overview")).json()).templates.find((t) => t.key === "abandoned_cart" && t.channel === "whatsapp" && t.language === "en").body === n, original, { timeout: 30_000 });
  await page.keyboard.press("Escape");

  // ---- Queue tab: send the waiting reminder now -> Simulated with text + wa.me link
  await goTab("Queue");
  const row = page.locator("li", { hasText: "Abandoned cart: 1 hour" }).filter({ hasText: "Test Priya" }).first();
  await row.waitFor();
  await shot("queue");
  await overflow("Queue tab");
  await row.click();
  const q = page.getByRole("dialog");
  await q.getByRole("button", { name: "Send now" }).click();
  // promotional messages are always held 9 pm - 9 am India time, even on "Send now"
  const istHour = new Date(Date.now() + 330 * 60_000).getUTCHours();
  if (istHour >= 21 || istHour < 9) {
    await q.getByText(/quiet hours/i).first().waitFor({ timeout: 30_000 });
    pass("night in India: Send now keeps the promotional message waiting for 9:30 am");
  } else {
    await q.getByText("Simulated").first().waitFor({ timeout: 30_000 });
  }
  const msg = await q.getByTestId("queue-message").innerText();
  check(/\S/.test(product.name) && msg.includes(product.name) && /STOP/.test(msg) && !/\{\{/.test(msg), "simulated message shows the filled-in text with the opt-out line");
  const href = await q.getByRole("link", { name: "Send via WhatsApp" }).getAttribute("href");
  check(/^https:\/\/wa\.me\/91\d{10}\?text=/.test(href || ""), "one-tap wa.me link is present");
  await shot("queue-item");
  await overflow("queue item drawer");
  await page.keyboard.press("Escape");

  // ---- Results tab
  await goTab("Results");
  await page.getByText(/Waiting to go/).first().waitFor();
  await shot("results");
  await overflow("Results tab");

  for (const id of Object.keys(wasOn)) if (!wasOn[id]) await api("/api/admin/automations", { action: "toggle_flow", id, enabled: false });

  check(problems.length === 0, `no console errors, hydration warnings or failed requests${problems.length ? ": " + problems.slice(0, 5).join(" | ") : ""}`);
  await browser.close();
}

for (const w of (process.env.VIEWPORTS || "375,1280").split(",").map((x) => Number(x.trim())).filter(Boolean)) {
  try {
    await run(w);
  } catch (e) {
    fail(`${w}px crashed: ${String(e.message || e).slice(0, 400)}`);
  }
}
console.log(failures.length ? `\n${failures.length} FAILED` : "\nAll checks passed");
process.exit(failures.length ? 1 : 0);
