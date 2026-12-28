#!/usr/bin/env node
/**
 * Load test for the storefront (autocannon). Run against a PRODUCTION build, never `next dev`:
 *
 *   npm run build && npm start            # in another terminal (PORT=3000)
 *   BASE_URL=http://localhost:3000 DURATION=20 CONNECTIONS=50 node tests/load/run.mjs
 *
 * Env:
 *   BASE_URL         default http://localhost:3000
 *   DURATION         seconds per phase, default 15
 *   CONNECTIONS      concurrent connections, default 50
 *   PIPELINING       requests in flight per connection, default 1
 *   PHASES           comma list of: home,shop,product,api-products,quote,mix   (default: all)
 *   PRODUCT_SLUG     product page to hit (default: first published product from /api/products)
 *   SPOOF_IP         1 (default) = send a random X-Forwarded-For per request so the per-IP rate limiter
 *                    (quote: 120 / 10 min) does not turn the test into a rate-limit test. Only meaningful when
 *                    the app is NOT configured to trust a proxy header you cannot set; set 0 to test the limiter.
 *   MAX_ERROR_RATE   fail (exit 1) when errors / requests exceeds this, default 0.01
 *   P95_BUDGET_MS    optional: fail when any phase p95 exceeds it
 *   JSON_OUT         optional path to write the full results as JSON
 *
 * "Errors" = connection errors + timeouts + non-2xx responses (a 429 / 503 counts, and is broken out by status).
 */
import autocannon from "autocannon";
import fs from "node:fs";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const DURATION = Math.max(1, Number(process.env.DURATION) || 15);
const CONNECTIONS = Math.max(1, Number(process.env.CONNECTIONS) || 50);
const PIPELINING = Math.max(1, Number(process.env.PIPELINING) || 1);
const SPOOF_IP = process.env.SPOOF_IP !== "0";
const MAX_ERROR_RATE = Number(process.env.MAX_ERROR_RATE ?? 0.01);
const P95_BUDGET = process.env.P95_BUDGET_MS ? Number(process.env.P95_BUDGET_MS) : null;
const ALL = ["home", "shop", "product", "api-products", "quote", "mix"];
const PHASES = (process.env.PHASES ? process.env.PHASES.split(",").map((s) => s.trim()) : ALL).filter((p) => ALL.includes(p));

const randomIp = () => `10.${(Math.random() * 255) | 0}.${(Math.random() * 255) | 0}.${1 + ((Math.random() * 253) | 0)}`;
const pct = (sorted, p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)] : 0);

async function discover() {
  const res = await fetch(`${BASE}/api/products`, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`GET /api/products -> ${res.status}. Is the server running at ${BASE}?`);
  const { products = [] } = await res.json();
  if (!products.length) throw new Error("The catalogue is empty: nothing realistic to test. Seed products first (npm run db:setup).");
  const slug = process.env.PRODUCT_SLUG || products[0].slug;
  // a purchasable pack for the quote body (price > 0); Honey Mixed Nuts is enquiry-only and would only test the 400 path
  const buyable = products.find((p) => (p.variants?.length ? p.variants.some((v) => v.price > 0) : p.price > 0)) || products[0];
  const variant = buyable.variants?.find((v) => v.price > 0) || buyable.variants?.[0];
  return { slug, quoteBody: JSON.stringify({ items: [{ id: buyable.id, weight: variant?.size, quantity: 1 }], state: "Tamil Nadu" }) };
}

const get = (path, extra = {}) => ({ method: "GET", path, headers: { accept: "text/html,application/json", "accept-encoding": "gzip", ...extra } });

function requestsFor(phase, ctx) {
  const quote = { method: "POST", path: "/api/quote", headers: { "content-type": "application/json" }, body: ctx.quoteBody };
  const page = {
    home: get("/"),
    shop: get("/shop"),
    product: get(`/product/${ctx.slug}`),
    "api-products": get("/api/products", { accept: "application/json" }),
    quote,
  };
  if (phase !== "mix") return [page[phase]];
  // Realistic mix of a WhatsApp-broadcast spike: mostly landing + product pages, some search/API, a few cart quotes.
  const weights = [["home", 25], ["shop", 20], ["product", 30], ["api-products", 15], ["quote", 10]];
  return weights.flatMap(([k, w]) => Array.from({ length: w }, () => page[k]));
}

function runPhase(name, ctx) {
  return new Promise((resolve, reject) => {
    const times = [];
    const opts = {
      url: BASE,
      connections: CONNECTIONS,
      pipelining: PIPELINING,
      duration: DURATION,
      timeout: 30,
      requests: requestsFor(name, ctx),
    };
    // a fresh spoofed client IP per request
    if (SPOOF_IP) opts.requests = opts.requests.map((r) => ({ ...r, setupRequest: (req) => ({ ...req, headers: { ...req.headers, "x-forwarded-for": randomIp() } }) }));
    const inst = autocannon(opts, (err, r) => {
      if (err) return reject(err);
      times.sort((a, b) => a - b);
      const non2xx = r.non2xx || 0;
      const total = r.requests.total;
      const errors = r.errors + r.timeouts + non2xx;
      resolve({
        phase: name,
        requests: total,
        rps: Math.round(r.requests.average),
        p50: pct(times, 50),
        p95: pct(times, 95),
        p99: pct(times, 99),
        max: times.length ? times[times.length - 1] : 0,
        connErrors: r.errors,
        timeouts: r.timeouts,
        non2xx,
        statuses: Object.fromEntries(Object.entries(r.statusCodeStats || {}).map(([k, v]) => [k, v.count])),
        errorRate: total + r.errors ? errors / (total + r.errors) : 0,
        mbPerSec: +(r.throughput.average / 1048576).toFixed(2),
      });
    });
    inst.on("response", (_client, _status, _bytes, ms) => times.push(ms));
  });
}

const fmt = (n) => String(Math.round(n * 10) / 10).padStart(8);
console.log(`Load test -> ${BASE}  | ${CONNECTIONS} connections x ${DURATION}s per phase | phases: ${PHASES.join(", ")}`);
let ctx;
try {
  ctx = await discover();
} catch (e) {
  console.error("Setup failed:", e.message);
  process.exit(2);
}
console.log(`Product page: /product/${ctx.slug}   Quote body: ${ctx.quoteBody}\n`);

const results = [];
for (const phase of PHASES) {
  process.stdout.write(`running ${phase} ... `);
  try {
    const r = await runPhase(phase, ctx);
    results.push(r);
    console.log(`${r.rps} req/s`);
  } catch (e) {
    console.log("failed:", e.message);
    results.push({ phase, failed: e.message });
  }
}

console.log("\nphase           req/s   p50 ms   p95 ms   p99 ms   max ms   requests  conn-err  timeouts   non-2xx  status codes");
for (const r of results) {
  if (r.failed) {
    console.log(`${r.phase.padEnd(14)}  FAILED: ${r.failed}`);
    continue;
  }
  console.log(
    `${r.phase.padEnd(14)} ${String(r.rps).padStart(7)} ${fmt(r.p50)} ${fmt(r.p95)} ${fmt(r.p99)} ${fmt(r.max)} ${String(r.requests).padStart(10)} ${String(r.connErrors).padStart(9)} ${String(r.timeouts).padStart(9)} ${String(r.non2xx).padStart(9)}  ${JSON.stringify(r.statuses)}`
  );
}
if (process.env.JSON_OUT) fs.writeFileSync(process.env.JSON_OUT, JSON.stringify({ base: BASE, connections: CONNECTIONS, duration: DURATION, results }, null, 2));

let bad = false;
for (const r of results) {
  if (r.failed || r.errorRate > MAX_ERROR_RATE) bad = true;
  if (P95_BUDGET && r.p95 > P95_BUDGET) bad = true;
}
console.log(bad ? `\nFAIL: error rate above ${MAX_ERROR_RATE * 100}%${P95_BUDGET ? ` or p95 above ${P95_BUDGET} ms` : ""}, or a phase failed.` : "\nOK: within the error/latency budget.");
process.exit(bad ? 1 : 0);
