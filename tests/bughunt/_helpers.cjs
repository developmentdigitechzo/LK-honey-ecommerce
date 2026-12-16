// Shared helpers for the bug-hunt tests (not a test file itself: no ".test." in the name).
const { NextRequest } = require("next/server");

let ipCounter = 1;
/** A fresh client IP per request so the in-memory rate limiter never interferes. */
function req(url, { method = "POST", body, raw, cookies = {}, headers = {} } = {}) {
  const h = { "content-type": "application/json", "x-forwarded-for": `10.0.${Math.floor(ipCounter / 250)}.${ipCounter++ % 250}`, ...headers };
  const cookie = Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; ");
  if (cookie) h.cookie = cookie;
  const init = { method, headers: h };
  if (method !== "GET" && method !== "HEAD") init.body = raw !== undefined ? raw : body === undefined ? undefined : JSON.stringify(body);
  return new NextRequest(url.startsWith("http") ? url : `http://localhost${url}`, init);
}

async function call(handler, r) {
  const res = await handler(r);
  let json = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, json, res };
}

function quiet() {
  const e = console.error, w = console.warn;
  console.error = () => {};
  console.warn = () => {};
  return () => { console.error = e; console.warn = w; };
}

const customer = (over = {}) => ({
  fullName: "Test Buyer", email: "buyer@example.com", phone: "9000000001", address: "1 Main St",
  city: "Tirunelveli", pincode: "627001", state: "Tamil Nadu", ...over,
});

module.exports = { req, call, quiet, customer };
