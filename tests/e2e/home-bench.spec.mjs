/**
 * Homepage honey bench (plain node + Playwright), read-only.   BASE_URL=http://localhost:3100 node tests/e2e/home-bench.spec.mjs
 * At 360, 390 and 1366: nuts drop in and out, WhatsApp message lists the picks, hibiscus petals open, a honey can be
 * added to the cart, arrow keys move the tabs, targets are 44px or more, no sideways overflow, no page errors.
 */
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE_URL || "http://localhost:3100";
let pass = 0, fail = 0;
const ok = (c, n) => { c ? pass++ : fail++; if (!c) console.log("FAIL", n); };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
await Promise.all([[360, 740], [390, 844], [1366, 768]].map(async ([width, height]) => {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.waitForTimeout(800);
  const b = page.getByTestId("honey-bench");
  const w = (n) => `${width}: ${n}`;
  await b.getByRole("button", { name: /Almond/ }).click();
  await b.getByRole("button", { name: /Cashew/ }).click();
  ok((await b.locator("[data-nut]").count()) === 2, w("two nuts in the jar"));
  const href = await b.getByRole("link", { name: /Ask for the price/ }).getAttribute("href");
  ok(decodeURIComponent(href || "").includes("Almond, Cashew"), w("WhatsApp message lists the picks"));
  await b.getByRole("button", { name: /Almond/ }).click();
  ok((await b.locator("[data-nut]").count()) === 1, w("second tap takes it out"));
  const small = await b.locator("button").evaluateAll((l) => l.map((e) => e.getBoundingClientRect()).filter((r) => r.width && (r.height < 44 || r.width < 44)).length);
  ok(small === 0, w(`all bench buttons are 44px or more (${small} small)`));
  await b.getByRole("tab", { name: "Mixed nuts" }).focus();
  await page.keyboard.press("ArrowRight");
  ok((await b.getByRole("tab", { name: "Hibiscus" }).getAttribute("aria-selected")) === "true", w("arrow key moves to Hibiscus"));
  for (const n of ["Colour", "In a glass", "On a plate", "At home here"]) await b.getByRole("button", { name: n }).click();
  ok((await b.locator(".hb-petal[data-open]").count()) === 5, w("all petals open"));
  await b.getByRole("tab", { name: "Eucalyptus" }).click();
  await b.getByRole("button", { name: "Dosa" }).click();
  await page.waitForFunction(() => { const i = document.querySelector(".hb-shot"); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 15000 }).then(() => ok(true, ""), () => ok(false, w("serving photo loads")));
  await b.getByRole("button", { name: /^1 kg/ }).click();
  await b.getByRole("button", { name: /Add 1 kg for/ }).click();
  await page.waitForTimeout(1600);
  const cart = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  ok(/1 kg/.test(cart) && /eucalyptus/i.test(cart), w("1 kg pack is in the cart"));
  ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, w("no sideways overflow"));
  ok((await page.locator("h1").count()) === 1, w("one h1"));
  ok(errors.length === 0, w("no page errors: " + errors.join(" | ")));
  await ctx.close();
}));
await browser.close();
console.log(`home bench: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
