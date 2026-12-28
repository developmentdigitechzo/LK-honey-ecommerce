/**
 * Admin reviews (A-01) and role fail-closed (A-22). JSON store (no DATABASE_URL).
 * Run: node --require ./tests/setup/register.cjs --test tests/regression-admin-reviews.test.cjs
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { req, call, quiet, customer } = require("./helpers/bughunt.cjs");

const session = require("@/lib/session");
const { insertOrderOnce } = require("@/lib/orders-store");

const asRole = (role, email = `${role}@example.com`) => ({ [session.ADMIN_COOKIE]: session.createToken("admin", email, email, { adminRole: role }) });
const owner = () => asRole("super_admin", "owner@example.com");
const reviews = () => require("@/app/api/reviews/route");

const post = (body, cookies) => call(reviews().POST, req("/api/reviews", { body, cookies }));
const list = (qs, cookies) => call(reviews().GET, req(`/api/reviews${qs}`, { method: "GET", cookies }));

test("A-01 admin-entered review needs a source", async () => {
  const restore = quiet();
  try {
    const r = await post({ name: "Meena", comment: "Lovely honey", rating: 5 }, owner());
    assert.equal(r.status, 400, JSON.stringify(r.json));
    assert.match(r.json.error, /where this review came from/i);
  } finally {
    restore();
  }
});

test("A-01 admin-entered review is pending and NOT verified, even when the client sends verified/approved", async () => {
  const restore = quiet();
  try {
    const r = await post({ name: "Meena", comment: "Lovely honey", rating: 5, source: "WhatsApp", verified: true, status: "approved" }, owner());
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.review.status, "pending");
    assert.equal(r.json.review.verified, false);
    assert.equal(r.json.review.source, "WhatsApp");

    // the storefront never sees it
    const pub = await list("", {});
    assert.equal(pub.json.reviews.some((x) => x.id === r.json.review.id), false);
    // the admin list shows it with its source
    const adm = await list("?status=pending", owner());
    const mine = adm.json.reviews.find((x) => x.id === r.json.review.id);
    assert.ok(mine, "admin sees the pending review");
    assert.equal(mine.source, "WhatsApp");
    assert.equal(mine.addedByAdmin, true);
  } finally {
    restore();
  }
});

test("A-01 verified is only honoured with a real order id", async () => {
  const restore = quiet();
  try {
    const bogus = await post({ name: "A", comment: "ok", source: "Phone", verifiedOrderId: "LK-DOES-NOT-EXIST" }, owner());
    assert.equal(bogus.json.review.verified, false);

    const order = await insertOrderOnce({
      customer: customer(), items: [], subtotal: 100, deliveryCharge: 0, discount: 0, totalAmount: 100,
      paymentMethod: "Cash on Delivery", paymentStatus: "Pending", status: "Placed",
    });
    const id = order?.id || order?.order?.id;
    assert.ok(id, "order created");
    const real = await post({ name: "B", comment: "ok", source: "Phone", verifiedOrderId: id }, owner());
    assert.equal(real.json.review.verified, true);
    assert.equal(real.json.review.status, "pending");
  } finally {
    restore();
  }
});

test("A-01 PATCH cannot flip verified on without an order id, and approve still works", async () => {
  const restore = quiet();
  try {
    const r = await post({ name: "C", comment: "fine", source: "In person" }, owner());
    const id = r.json.review.id;
    const patch = await call(reviews().PATCH, req("/api/reviews", { method: "PATCH", body: { id, verified: true, status: "approved" }, cookies: owner() }));
    assert.equal(patch.status, 200, JSON.stringify(patch.json));
    assert.equal(patch.json.review.verified, false);
    assert.equal(patch.json.review.status, "approved");
  } finally {
    restore();
  }
});

test("A-01 visitors cannot set verified or approved", async () => {
  const restore = quiet();
  try {
    const r = await post({ name: "Visitor", comment: "nice", verified: true, status: "approved", source: "x" }, {});
    assert.equal(r.status, 200);
    assert.equal(r.json.review.verified, false);
    assert.equal(r.json.review.status, "pending");
    assert.equal(r.json.pending, true);
  } finally {
    restore();
  }
});

test("A-22 roleOf fails closed: an unrecognised role gets no access", () => {
  const p = require("@/lib/permissions");
  const { roleAllows } = require("@/lib/admin-guard");
  for (const bad of ["owner", "admin", "SUPER_ADMIN", "superadmin", "root", "x"]) {
    const role = p.roleOf(bad);
    assert.notEqual(role, "super_admin", bad);
    assert.equal(p.canAccessPage(role, "/admin/dashboard"), false, bad);
    assert.equal(p.canAccessPage(role, "/admin/reviews"), false, bad);
    assert.equal(p.canAccessApi(role, "/api/orders", "GET"), false, bad);
    assert.equal(p.canAccessApi(role, "/api/reviews", "POST"), false, bad);
    assert.equal(roleAllows(role, "inbox", "GET"), false, bad);
    assert.equal(roleAllows(role, "dashboard", "GET"), false, bad);
  }
  assert.equal(p.roleOf("manager"), "manager");
  assert.equal(p.roleOf("staff"), "staff");
  assert.equal(p.roleOf("super_admin"), "super_admin");
});

test("A-22 an admin token with an unknown role is refused by the API guard", async () => {
  const restore = quiet();
  try {
    const bad = asRole("wizard");
    const r = await call(reviews().PATCH, req("/api/reviews", { method: "PATCH", body: { id: "x", status: "approved" }, cookies: bad }));
    assert.equal(r.status, 403, JSON.stringify(r.json));
    const g = await list("?status=pending", bad);
    assert.equal(g.json.reviews.length === 0 || g.json.reviews.every((x) => x.status === "approved"), true);
  } finally {
    restore();
  }
});
