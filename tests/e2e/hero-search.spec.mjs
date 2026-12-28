/**
 * Hero story order and alignment, and the search panel's status.
 * BASE_URL=http://localhost:3100 CHROMIUM_PATH=/opt/pw-browsers/chromium node tests/e2e/hero-search.spec.mjs
 */
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE_URL || "http://localhost:3100";
let pass = 0, fail = 0;
const ok = (c, name, extra = "") => (c ? pass++ : (fail++, console.log("FAIL", name, extra)));

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
// The drip and the comb, measured on the two photos (fractions of width and height).
const PHOTO = {
  "bg-mobile": { tip: [0.745, 0.465], comb: [0.62, 0.92, 0.3, 0.42] },
  "bg-desktop": { tip: [0.761, 0.5], comb: [0.69, 0.87, 0.18, 0.4] },
};
const SIZES = [[320, 568], [360, 640], [375, 667], [393, 660], [393, 852], [430, 932], [820, 1180], [844, 390], [667, 375], [1024, 768], [1366, 768], [1920, 1080], [2560, 1080]];

async function hero([w, h]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1000 });
  const page = await ctx.newPage();
  const t = `[${w}x${h}]`;
  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.waitForTimeout(1200);
  const at = async (p) => {
    await page.evaluate((q) => {
      const e = document.querySelector(".lk-hs");
      scrollTo({ top: e.offsetTop + q * (e.offsetHeight - innerHeight), behavior: "instant" });
    }, p);
    // The page writes --p on its next frame, which can be late on a busy machine: wait for it instead of guessing.
    await page.waitForFunction((q) => Math.abs(Number(document.querySelector(".lk-hs").style.getPropertyValue("--p")) - q) < 0.01, p, { timeout: 15000 });
    await page.waitForTimeout(60);
    return page.evaluate(() => {
      const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, cx: b.x + b.width / 2, cy: b.y + b.height / 2 }; };
      const o = (s) => Number(getComputedStyle(document.querySelector(s)).opacity);
      const bg = document.querySelector(".lk-hs-bg");
      return { src: bg.currentSrc.match(/bg-\w+/)[0], bg: r(".lk-hs-bg"), jar: r(".lk-hs-jar"), landed: r(".lk-hs-bee-landed"), drop: r(".lk-hs-drop"),
        beeOn: o(".lk-hs-bee-landed"), flyOn: o(".lk-hs-bee-fly"), dropOn: o(".lk-hs-drop"), pour: getComputedStyle(document.querySelector(".lk-hs")).getPropertyValue("--p") };
    });
  };
  const start = await page.evaluate(() => {
    const R = (e) => e.getBoundingClientRect();
    const chat = [...document.querySelectorAll("button")].find((b) => /honey guide/i.test(b.getAttribute("aria-label") || b.textContent));
    const c = chat && R(chat);
    return c && c.width ? [...document.querySelectorAll(".lk-hs-copy a")].filter((a) => { const r = R(a); return r.width && r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top; }).length : -1;
  });
  ok(start === 0, `${t} chat button does not cover the hero buttons`, String(start));
  const flying = await at(0.2);
  ok(flying.beeOn === 0 && flying.dropOn === 0, `${t} no honey while the bee is flying`);
  const sat = await at(0.355);
  const { tip, comb } = PHOTO[sat.src];
  const X = (u) => sat.bg.x + u * sat.bg.w, Y = (v) => sat.bg.y + v * sat.bg.h;
  ok(sat.beeOn === 1 && sat.flyOn === 0, `${t} bee has landed`);
  ok(sat.dropOn === 0, `${t} honey has not started when the bee lands`, sat.dropOn);
  ok(sat.landed.cx > X(comb[0]) && sat.landed.cx < X(comb[1]) && sat.landed.cy > Y(comb[2]) && sat.landed.cy < Y(comb[3]), `${t} bee sits on the comb`, JSON.stringify(sat.landed));
  ok(sat.landed.x >= 0 && sat.landed.x + sat.landed.w <= w && sat.landed.y >= 0, `${t} bee is on screen`);
  ok(Math.abs(sat.jar.cx - X(tip[0])) < 2, `${t} jar is under the drip`, `${sat.jar.cx} vs ${X(tip[0])}`);
  const rim = sat.jar.y + sat.jar.h * 0.12;
  ok(rim > Y(tip[1]) && rim - Y(tip[1]) < sat.bg.h * 0.07, `${t} jar mouth is just below the drip`);
  ok(sat.jar.x + sat.jar.w * 0.12 >= 0 && sat.jar.x + sat.jar.w * 0.88 <= w + 1, `${t} jar fits the screen`, JSON.stringify(sat.jar));
  const falling = await at(0.49);
  ok(falling.dropOn === 1 && Math.abs(falling.drop.cx - falling.jar.cx) < 2, `${t} the drop falls into the middle of the jar`, JSON.stringify([falling.dropOn, falling.drop.cx, falling.jar.cx, falling.pour]));
  const copy = await page.locator("#home-hero-title").boundingBox();
  ok(w >= 1024 || copy.y + copy.height <= falling.bg.y + comb[3] * falling.bg.h || w > h, `${t} headline is clear of the comb`);
  const hits = await page.evaluate(() => {
    const bee = document.querySelector(".lk-hs-bee-landed").getBoundingClientRect();
    return [...document.querySelectorAll(".lk-hs-copy h1 span, .lk-hs-copy a")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.left < bee.right && r.right > bee.left && r.top < bee.bottom && r.bottom > bee.top; }).map((e) => e.textContent);
  });
  ok(hits.length === 0, `${t} no text or button over the bee`, hits.join());
  ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${t} no sideways scroll`);
  await ctx.close();
}
for (let i = 0; i < SIZES.length; i += 4) await Promise.all(SIZES.slice(i, i + 4).map(hero));

async function search([w, h]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1000 });
  const page = await ctx.newPage();
  const t = `[search ${w}]`;
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  let release;
  const gate = new Promise((r) => (release = r));
  let mode = "fail";
  await page.route("**/api/products*", async (route) => {
    if (mode === "fail") return route.abort();
    await gate;
    return route.continue();
  });
  await page.goto(BASE + "/about", { waitUntil: "load" });
  await page.waitForTimeout(600);
  if (w < 1024) await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("button", { name: "Search" }).click();
  else await page.keyboard.press("/");
  const box = page.getByRole("searchbox", { name: "Search products" });
  await box.waitFor();
  const st = () => page.locator(".lk-sp .lk-sf").getAttribute("data-state");
  await page.getByRole("heading", { name: "Could not load products" }).waitFor();
  ok((await st()) === "error", `${t} failure is shown`);
  mode = "slow";
  await page.getByRole("button", { name: "Retry" }).click();
  await page.waitForTimeout(150);
  ok((await st()) === "loading" && (await page.locator(".lk-sp .lk-sf-count").innerText()) === "Loading", `${t} loading is shown`);
  release();
  await page.locator(".lk-sp-row").first().waitFor();
  ok((await page.locator(".lk-sp-row").count()) === 4, `${t} all products before typing`);
  ok(await box.evaluate((e) => e === document.activeElement), `${t} field ready`);
  await box.fill("saffron");
  ok((await st()) === "found" && (await page.locator(".lk-sp .lk-sf-count").innerText()) === "1 found", `${t} count is shown`);
  ok((await page.locator(".lk-sp-row mark").innerText()).toLowerCase() === "saffron", `${t} match is marked`);
  await box.fill("zzzz");
  ok((await st()) === "none" && (await page.locator(".lk-sp-body").getByText("No results for").first().isVisible()), `${t} nothing found is shown`);
  await page.getByRole("button", { name: "Clear search" }).click();
  ok((await box.inputValue()) === "", `${t} clear works`);
  const b = await box.boundingBox();
  if (w < 640) ok(b.y > h * 0.75 && b.y + b.height <= h, `${t} field is in thumb reach`, JSON.stringify(b));
  const small = await page.locator(".lk-sp button:visible, .lk-sp a:visible").evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.textContent));
  ok(small.length === 0, `${t} tap targets are 44px or more`, small.join());
  await box.fill("forest");
  await page.locator(".lk-sp-row").first().click();
  await page.waitForURL("**/product/wild-forest-honey");
  ok((await page.locator(".lk-sp").count()) === 0, `${t} opens the product and closes`);
  await page.getByRole("button", { name: /^Search/ }).filter({ visible: true }).first().click();
  await page.getByRole("button", { name: "forest", exact: true }).click();
  ok((await box.inputValue()) === "forest", `${t} recent search is remembered`);
  ok(await box.evaluate((e) => e === document.activeElement), `${t} focus stays in the field after a recent search`);
  await box.press("Enter");
  await page.waitForURL("**/shop?q=forest");
  await page.waitForTimeout(500);
  ok((await page.locator(".lk-sp").count()) === 0, `${t} Enter opens the shop and the panel stays closed`);
  ok((await page.getByTestId("product-card").count()) === 1, `${t} Enter shows the match in the shop`);
  const again = page.getByRole("button", { name: /^Search/ }).filter({ visible: true }).first();
  await again.click();
  await box.last().fill("saffron");
  await box.last().press("Enter");
  await page.waitForTimeout(500);
  ok(page.url().includes("q=saffron") && /Saffron/.test(await page.getByTestId("product-card").first().innerText()), `${t} a new search on the shop page updates the list`, page.url());
  // The panel and the list use one rule, so the count in the panel is the count in the shop.
  await again.click();
  await box.last().fill("1kg");
  const inPanel = await page.locator(".lk-sp-row").count();
  await box.last().press("Enter");
  await page.waitForTimeout(500);
  ok(inPanel === 3 && (await page.getByTestId("product-card").count()) === inPanel, `${t} "1kg" gives the same products in the panel and the shop`);
  await page.goto(BASE + "/shop?availability=in-stock", { waitUntil: "load" });
  await page.waitForTimeout(700);
  await again.click();
  await box.last().press("Enter");
  await page.waitForTimeout(400);
  ok(page.url().includes("availability=in-stock"), `${t} Enter on an empty search keeps the filters`, page.url());
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  await again.click();
  await box.last().fill("honey");
  const room = await box.last().evaluate((e) => e.clientWidth);
  ok(room >= 120, `${t} typed words stay readable at 200% text size`, `${room}px`);
  await page.evaluate(() => (document.documentElement.style.fontSize = ""));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  await again.click();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  ok((await page.locator(".lk-sp").count()) === 0, `${t} Escape closes`);
  ok(errors.length === 0, `${t} no page errors`, errors.join(" | "));
  await ctx.close();
}
await Promise.all([[375, 667], [1366, 768]].map(search));
// The jar pictures are illustrations: each page that sells says so once, and no picture carries its own tag.
{
  const page = await browser.newPage({ viewport: { width: 375, height: 667 } });
  for (const url of ["/", "/shop", "/product/eucalyptus-honey", "/product/honey-mixed-nuts"]) {
    await page.goto(BASE + url, { waitUntil: "load" });
    await page.waitForTimeout(500);
    ok((await page.getByTestId("pack-note").count()) === 1, `[note] ${url} says it once`);
    ok((await page.getByText(/^Illustrat(ion|ive)/).count()) === 0, `[note] ${url} has no tag on pictures`);
    if (url !== "/shop" && url !== "/") ok((await page.getByTestId("label-band").count()) === 1, `[label] ${url} shows its label band`);
    else ok((await page.locator("img.lk-seal").count()) === 4, `[label] ${url} shows the four lid seals`);
  }
  ok(/22425586000245/.test(await page.locator("footer").innerText()), "[label] footer shows the FSSAI number");
  const org = (await page.locator('script[type="application/ld+json"]').allTextContents()).find((x) => x.includes('"Organization"')) || "";
  const street = JSON.parse(org).address.streetAddress;
  ok(/Colony/.test(street) && !/627011|Tamil Nadu/.test(street), "[label] structured data keeps city and PIN out of the street", street);
  await page.close();
}
await browser.close();
console.log(`hero + search: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
