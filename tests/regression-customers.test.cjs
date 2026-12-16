/**
 * Bug hunt: customer accounts, sessions, access control (JSON store).
 * Regression guards: each BH-* test reproduced a bug found in the bug hunt and passes since the fix.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { req, call, quiet } = require("./helpers/bughunt.cjs");

const session = require("@/lib/session");
const { insertOrderOnce } = require("@/lib/orders-store");

function cookieFrom(res) {
  return res.cookies.get(session.CUSTOMER_COOKIE)?.value;
}

const victimOrder = (phone, email) => ({
  customer: { fullName: "Victim", email, phone, address: "42 Secret Lane, Chennai", city: "Chennai", pincode: "600001", state: "Tamil Nadu" },
  items: [{ id: "lk-eucalyptus-honey", name: "Eucalyptus Honey", weight: "500 g", price: 750, quantity: 1 }],
  subtotal: 750, deliveryCharge: 0, discount: 0, totalAmount: 750,
  paymentMethod: "Cash on Delivery", paymentStatus: "Pending", status: "Placed",
});

test("BH-20 IDOR: a customer sets their profile phone to someone else's number and reads that person's orders (address included)", async () => {
  const restore = quiet();
  try {
    await insertOrderOnce(victimOrder("9876500001", "victim20@example.com"));
    const customers = require("@/app/api/customers/route");
    const orders = require("@/app/api/orders/route");
    const signup = await call(customers.POST, req("/api/customers", { body: { name: "Mallory", email: "mallory20@example.com", password: "secret123" } }));
    assert.equal(signup.status, 201, JSON.stringify(signup.json));
    const cookie = cookieFrom(signup.res);
    const id = signup.json.customer.id;
    const put = await call(customers.PUT, req("/api/customers", { method: "PUT", body: { id, phone: "+91 98765 00001" }, cookies: { [session.CUSTOMER_COOKIE]: cookie } }));
    // Either the phone change is refused, or it must not unlock someone else's orders.
    const mine = await call(orders.GET, req("/api/orders?mine=1", { method: "GET", cookies: { [session.CUSTOMER_COOKIE]: cookie } }));
    const leaked = (mine.json?.orders || []).filter((o) => o.customer?.email === "victim20@example.com");
    assert.equal(leaked.length, 0, `PUT ${put.status}; attacker sees victim order(s) with address "${leaked[0]?.customer?.address}"`);
  } finally {
    restore();
  }
});

test("BH-21 JSON customer lookup: any email containing digits matches a stranger by phone suffix (sign-up refused / login hits wrong account)", async () => {
  const restore = quiet();
  try {
    const { addCustomerToDb, getCustomerByIdentifierFromDb } = require("@/lib/customers-store");
    assert.equal((await addCustomerToDb({ name: "Ravi", email: "ravi21@example.com", phone: "9000000021", password: "secret123" })).success, true);
    // Different person, email happens to end in the digit "1"
    const found = await getCustomerByIdentifierFromDb("anu1@example.com");
    assert.equal(found, null, `lookup by "anu1@example.com" returned ${found?.email}`);
    const signup = await addCustomerToDb({ name: "Anu", email: "anu1@example.com", password: "secret123" });
    assert.equal(signup.success, true, signup.error);
  } finally {
    restore();
  }
});

test("BH-22 customer ids are `cust-${Date.now()}`: two sign-ups in the same millisecond share one id (and one session subject)", async () => {
  const restore = quiet();
  const realNow = Date.now;
  try {
    const { addCustomerToDb } = require("@/lib/customers-store");
    Date.now = () => 1_800_000_000_000; // same millisecond for both requests
    const [a, b] = await Promise.all([
      addCustomerToDb({ name: "A", email: "a22@example.com", password: "secret123" }),
      addCustomerToDb({ name: "B", email: "b22@example.com", password: "secret123" }),
    ]);
    Date.now = realNow;
    assert.equal(a.success && b.success, true);
    assert.notEqual(a.customer.id, b.customer.id, "duplicate customer id");
  } finally {
    Date.now = realNow;
    restore();
  }
});

test("BH-23 middleware blocks signed-in customers from POST /api/customers/cart (cart sync never works)", async () => {
  const restore = quiet();
  try {
    const { middleware } = require("@/middleware");
    const token = session.createToken("customer", "cust-1", "c@example.com");
    const res = await middleware(req("/api/customers/cart", { body: { items: [] }, cookies: { [session.CUSTOMER_COOKIE]: token } }));
    assert.notEqual(res.status, 401, "customer cart sync is rejected as 'Unauthorized. Please sign in as admin.'");
  } finally {
    restore();
  }
});

test("BH-24 role bypass: a Staff admin (no 'marketing' section) can create coupons through the public POST /api/coupons", async () => {
  const restore = quiet();
  try {
    const { middleware } = require("@/middleware");
    const staff = session.createToken("admin", "staff@example.com", "staff@example.com", { adminRole: "staff" });
    const cookies = { [session.ADMIN_COOKIE]: staff };
    const body = { code: "STAFF99", discountType: "percentage", discountValue: 99 };
    const mw = await middleware(req("/api/coupons", { body, cookies }));
    const { POST } = require("@/app/api/coupons/route");
    const r = mw.status === 200 ? await call(POST, req("/api/coupons", { body, cookies })) : { status: mw.status };
    assert.ok(r.status === 401 || r.status === 403, `staff created a 99% coupon (status ${r.status})`);
  } finally {
    restore();
  }
});

test("BH-25 a deleted customer's still-valid session keeps listing orders for the old email", async () => {
  const restore = quiet();
  try {
    await insertOrderOnce(victimOrder("9876500025", "gone25@example.com"));
    const { addCustomerToDb, deleteCustomerFromDb } = require("@/lib/customers-store");
    const c = await addCustomerToDb({ name: "Gone", email: "gone25@example.com", password: "secret123" });
    const token = session.createToken("customer", c.customer.id, c.customer.email);
    assert.equal(await deleteCustomerFromDb(c.customer.id), true);
    const orders = require("@/app/api/orders/route");
    const r = await call(orders.GET, req("/api/orders?mine=1", { method: "GET", cookies: { [session.CUSTOMER_COOKIE]: token } }));
    assert.notEqual(r.status, 200, `deleted account still gets ${r.json?.orders?.length} order(s)`);
  } finally {
    restore();
  }
});

test("BH-26 login brute-force limit is keyed on the raw identifier: '+91 98765 00026' / '098765-00026' get fresh attempts for the same account", async () => {
  const restore = quiet();
  try {
    const { addCustomerToDb } = require("@/lib/customers-store");
    assert.equal((await addCustomerToDb({ name: "Bf", email: "bf26@example.com", phone: "9876500026", password: "right-password" })).success, true);
    const { POST } = require("@/app/api/customers/login/route");
    const ip = { "x-forwarded-for": "203.0.113.26" };
    for (let i = 0; i < 8; i++) await call(POST, req("/api/customers/login", { body: { identifier: "9876500026", password: `wrong-${i}` }, headers: ip }));
    const blocked = await call(POST, req("/api/customers/login", { body: { identifier: "9876500026", password: "x" }, headers: ip }));
    assert.equal(blocked.status, 429);
    const variant = await call(POST, req("/api/customers/login", { body: { identifier: "+91 98765 00026", password: "wrong-again" }, headers: ip }));
    assert.equal(variant.status, 429, `same account, same IP, reformatted number -> ${variant.status} (another 8 guesses)`);
  } finally {
    restore();
  }
});
