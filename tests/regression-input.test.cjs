/**
 * Bug hunt: malformed / null / wrong-type / huge input on public POST endpoints.
 * Regression guards: each BH-* test reproduced a bug found in the bug hunt and passes since the fix.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { req, call, quiet } = require("./helpers/bughunt.cjs");

const ROUTES = {
  "/api/orders": "@/app/api/orders/route",
  "/api/customers": "@/app/api/customers/route",
  "/api/customers/login": "@/app/api/customers/login/route",
  "/api/customers/forgot": "@/app/api/customers/forgot/route",
  "/api/customers/reset": "@/app/api/customers/reset/route",
  "/api/contact": "@/app/api/contact/route",
  "/api/subscribers": "@/app/api/subscribers/route",
  "/api/reviews": "@/app/api/reviews/route",
  "/api/coupons": "@/app/api/coupons/route",
  "/api/notify-me": "@/app/api/notify-me/route",
};

for (const [path, mod] of Object.entries(ROUTES)) {
  test(`BH-01 ${path}: malformed JSON or a JSON null body must be a 400, not a 500`, async () => {
    const restore = quiet();
    try {
      const { POST } = require(mod);
      for (const raw of ["not json", "null"]) {
        const r = await call(POST, req(path, { raw }));
        assert.equal(r.status, 400, `${path} body=${raw} -> ${r.status} ${JSON.stringify(r.json)}`);
      }
    } finally {
      restore();
    }
  });
}

test("BH-02 /api/contact and /api/subscribers: internal error text is leaked to the client", async () => {
  const restore = quiet();
  try {
    const contact = require("@/app/api/contact/route");
    const subs = require("@/app/api/subscribers/route");
    const a = await call(contact.POST, req("/api/contact", { raw: "null" }));
    const b = await call(subs.POST, req("/api/subscribers", { raw: "{bad" }));
    for (const r of [a, b]) {
      assert.doesNotMatch(String(r.json?.error), /Cannot read properties|Unexpected token|is not valid JSON|is not a function/, `leaks: ${r.json?.error}`);
    }
  } finally {
    restore();
  }
});

test("BH-03 /api/contact: wrong-type name (number) crashes with 500 instead of 400", async () => {
  const restore = quiet();
  try {
    const { POST } = require("@/app/api/contact/route");
    const r = await call(POST, req("/api/contact", { body: { name: 123, email: "a@b.co", message: "hi" } }));
    assert.equal(r.status, 400, JSON.stringify(r.json));
  } finally {
    restore();
  }
});

test("BH-04 /api/contact: no email format check and no size cap (2 MB message is stored)", async () => {
  const restore = quiet();
  try {
    const { POST } = require("@/app/api/contact/route");
    const bad = await call(POST, req("/api/contact", { body: { name: "A", email: "not-an-email", message: "hi" } }));
    assert.equal(bad.status, 400, "invalid email must be rejected");
    const huge = await call(POST, req("/api/contact", { body: { name: "A", email: "a@b.co", message: "x".repeat(2_000_000) } }));
    assert.equal(huge.status, 400, "a 2 MB message must be rejected (or truncated), it was stored as-is");
  } finally {
    restore();
  }
});

test("BH-05 /api/subscribers: email of the wrong type (number) crashes with 500", async () => {
  const restore = quiet();
  try {
    const { POST } = require("@/app/api/subscribers/route");
    const r = await call(POST, req("/api/subscribers", { body: { email: 123 } }));
    assert.equal(r.status, 400, JSON.stringify(r.json));
  } finally {
    restore();
  }
});

test("BH-06 /api/subscribers: arbitrary `source` (5 000 chars) is stored unvalidated", async () => {
  const restore = quiet();
  try {
    const { POST } = require("@/app/api/subscribers/route");
    const r = await call(POST, req("/api/subscribers", { body: { email: "src@example.com", source: "x".repeat(5000) } }));
    assert.ok(r.status === 400 || ["footer", "community_banner", "checkout"].includes(r.json?.subscriber?.source), `stored source of length ${r.json?.subscriber?.source?.length}`);
  } finally {
    restore();
  }
});
