/**
 * Admin additions: staff notes/tags (orders + customers), low-stock preference, payment mode label,
 * dashboard status counts and the CSV formula guard. JSON store, isolated LK_DATA_DIR.
 * Run: node --require ./tests/setup/register.cjs --test tests/admin-notes-prefs.test.cjs
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { req, call } = require("./helpers/bughunt.cjs");

process.env.ADMIN_EMAIL = "owner@lkhoney.test";
process.env.ADMIN_PASSWORD = "Owner-Pass-2026!";

const session = require("@/lib/session");
const notes = require("@/lib/admin-notes");
const prefs = require("@/lib/admin-prefs");
const { paymentMode } = require("@/lib/admin-payments");
const { statusCounts, csvCell, lowStock } = require("@/components/admin/analytics");

const asRole = (role, email = `${role}@example.com`) => ({ [session.ADMIN_COOKIE]: session.createToken("admin", email, email, { adminRole: role }) });
const own = () => asRole("super_admin", process.env.ADMIN_EMAIL);
const route = (p) => require(`@/app/api/${p}/route`);
const notesApi = (method, body, cookies = own(), qs = "") => call(route("admin/notes")[method], req(`/api/admin/notes${qs}`, { method, body, cookies }));

test("notesKey is scoped, lower-cased and strips unsafe characters", () => {
  assert.equal(notes.notesKey("order", "LK-123"), "order:lk-123");
  assert.equal(notes.notesKey("customer", "A@B.com <x>"), "customer:a@b.comx");
  assert.equal(notes.notesKey("order", "  "), null);
  assert.equal(notes.notesKey("other", "x"), null);
});

test("cleanTags: trims, lower-cases, dedupes, strips markup, caps count and length", () => {
  assert.deepEqual(notes.cleanTags([" Gift Buyer ", "gift buyer", "<b>VIP</b>", "", 5]), ["gift buyer", "bvip/b", "5"]);
  assert.equal(notes.cleanTags(Array.from({ length: 30 }, (_, i) => `t${i}`)).length, notes.MAX_TAGS);
  assert.equal(notes.cleanTags(["x".repeat(80)])[0].length, notes.MAX_TAG_LENGTH);
  assert.deepEqual(notes.cleanTags("not an array"), []);
});

test("notes: add, newest first, kinds kept, delete, empty text refused", async () => {
  await notes.addNote("order", "LK-9", "first", "a@x.com");
  const d = await notes.addNote("order", "LK-9", "Refund of 500 sent via Razorpay", "a@x.com", "refund");
  assert.equal(d.notes[0].kind, "refund");
  assert.equal(d.notes.length, 2);
  await assert.rejects(() => notes.addNote("order", "LK-9", "   ", "a@x.com"), /Write the note/);
  const after = await notes.deleteNote("order", "LK-9", d.notes[0].id);
  assert.equal(after.notes.length, 1);
  assert.equal(after.notes[0].text, "first");
});

test("notes: very long text is cut and the list is capped", async () => {
  const long = "y".repeat(2000);
  let d;
  for (let i = 0; i < notes.MAX_NOTES + 5; i++) d = await notes.addNote("customer", "cap", long, "a");
  assert.equal(d.notes.length, notes.MAX_NOTES);
  assert.equal(d.notes[0].text.length, notes.MAX_NOTE_LENGTH);
});

test("API /api/admin/notes: 401 without a session, add note + tags + list with a session", async () => {
  const anon = await notesApi("GET", undefined, {}, "?scope=customer");
  assert.equal(anon.status, 401);
  const add = await notesApi("POST", { scope: "customer", key: "9876543210", action: "add_note", text: "Prefers 1 kg jars" });
  assert.equal(add.status, 200);
  assert.equal(add.json.notes[0].text, "Prefers 1 kg jars");
  const tag = await notesApi("POST", { scope: "customer", key: "9876543210", action: "set_tags", tags: ["Wholesale", "wholesale", "call back"] });
  assert.deepEqual(tag.json.tags, ["wholesale", "call back"]);
  const one = await notesApi("GET", undefined, own(), "?scope=customer&key=9876543210");
  assert.equal(one.json.notes.length, 1);
  const all = await notesApi("GET", undefined, own(), "?scope=customer");
  assert.deepEqual(all.json.summary["9876543210"], { tags: ["wholesale", "call back"], notes: 1 });
});

test("API /api/admin/notes: bad scope, empty key, empty note and unknown action are 400", async () => {
  assert.equal((await notesApi("POST", { scope: "x", key: "1", action: "add_note", text: "a" })).status, 400);
  assert.equal((await notesApi("POST", { scope: "order", key: "", action: "add_note", text: "a" })).status, 400);
  assert.equal((await notesApi("POST", { scope: "order", key: "LK-1", action: "add_note", text: "  " })).status, 400);
  assert.equal((await notesApi("POST", { scope: "order", key: "LK-1", action: "nope" })).status, 400);
  assert.equal((await notesApi("GET", undefined, own(), "?scope=nope")).status, 400);
});

test("API /api/admin/notes: a role without the orders section gets 403", async () => {
  const r = await notesApi("POST", { scope: "order", key: "LK-1", action: "add_note", text: "hi" }, asRole("none"));
  assert.equal(r.status, 403);
});

test("low-stock preference: default 5, clamps, rejects junk, persists", async () => {
  assert.equal((await prefs.getAdminPrefs()).lowStockThreshold, 5);
  assert.equal(prefs.cleanThreshold("12"), 12);
  assert.equal(prefs.cleanThreshold(-3), 0);
  assert.equal(prefs.cleanThreshold(99999), prefs.MAX_LOW_STOCK);
  assert.equal(prefs.cleanThreshold("abc"), 5);
  assert.equal(prefs.cleanThreshold(""), 5);
  const saved = await prefs.saveAdminPrefs({ lowStockThreshold: 8 });
  assert.equal(saved.lowStockThreshold, 8);
  assert.equal((await prefs.getAdminPrefs()).lowStockThreshold, 8);
  const api = await call(route("admin/prefs").PUT, req("/api/admin/prefs", { method: "PUT", body: { lowStockThreshold: 3 }, cookies: own() }));
  assert.equal(api.json.prefs.lowStockThreshold, 3);
  const anon = await call(route("admin/prefs").GET, req("/api/admin/prefs", { method: "GET" }));
  assert.equal(anon.status, 401);
});

test("lowStock honours the threshold and ignores untracked packs", () => {
  const p = { id: "p", name: "Honey", variants: [{ size: "500 g", stock: 4 }, { size: "1 kg", stock: 20 }, { size: "250 g" }] };
  assert.deepEqual(lowStock([p], 5).map((r) => r.pack), ["500 g"]);
  assert.deepEqual(lowStock([p], 25).map((r) => r.pack), ["500 g", "1 kg"]);
  assert.deepEqual(lowStock([p], 0), []);
});

test("paymentMode reads the key prefix and never needs the secret value", () => {
  assert.equal(paymentMode("rzp_test_abc", "s"), "test");
  assert.equal(paymentMode("rzp_live_abc", "s"), "live");
  assert.equal(paymentMode("rzp_live_abc", ""), "unset");
  assert.equal(paymentMode("", "s"), "unset");
  assert.equal(paymentMode(undefined, undefined), "unset");
});

test("payments-status route: 401 anonymous, mode for a signed-in admin, never returns a key", async () => {
  process.env.RAZORPAY_KEY_ID = "rzp_test_SECRETISH";
  process.env.RAZORPAY_KEY_SECRET = "shh";
  const anon = await call(route("admin/payments-status").GET, req("/api/admin/payments-status", { method: "GET" }));
  assert.equal(anon.status, 401);
  const r = await call(route("admin/payments-status").GET, req("/api/admin/payments-status", { method: "GET", cookies: own() }));
  assert.equal(r.json.razorpay, "test");
  assert.ok(!JSON.stringify(r.json).includes("SECRETISH"));
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
});

test("statusCounts lists every status, zero when empty", () => {
  const c = statusCounts([{ status: "Placed" }, { status: "Placed" }, { status: "Delivered" }, { status: "Weird" }]);
  assert.deepEqual(c, { Placed: 2, Processing: 0, Packed: 0, Shipped: 0, Delivered: 1, Cancelled: 0 });
});

test("csvCell guards formula starts in text (incl. tab/CR) but leaves numbers alone", () => {
  assert.equal(csvCell("=SUM(A1)"), `"'=SUM(A1)"`);
  assert.equal(csvCell("@cmd"), `"'@cmd"`);
  assert.equal(csvCell("\t1"), `"'\t1"`);
  assert.equal(csvCell(-5), `"-5"`);
  assert.equal(csvCell('say "hi"'), `"say ""hi"""`);
});
