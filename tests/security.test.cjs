const test = require("node:test");
const assert = require("node:assert/strict");

test("admin login fails with a clear message when no credentials are saved and no env is set", async () => {
  delete process.env.ADMIN_EMAIL;
  delete process.env.ADMIN_PASSWORD;
  const { verifyAdminLogin, ADMIN_NOT_CONFIGURED } = require("@/lib/admin-auth-store");
  for (const [e, p] of [["admin@example.com", "admin123"], ["admin@" + "zu" + "hihijabs.in", "Admin@123"] /* previous store's default */, ["", ""]]) {
    const r = await verifyAdminLogin(e, p);
    assert.equal(r.ok, false);
  }
  const r = await verifyAdminLogin("admin@example.com", "admin123");
  assert.equal(r.error, ADMIN_NOT_CONFIGURED);
  assert.equal(r.notConfigured, true);
});

test("admin bootstrap from env: short password refused, then saved hashed and env no longer needed", async () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const { verifyAdminLogin, getSavedAdminCredentials } = require("@/lib/admin-auth-store");
  process.env.ADMIN_EMAIL = "owner@example.com";
  process.env.ADMIN_PASSWORD = "short";
  assert.equal((await verifyAdminLogin("owner@example.com", "short")).ok, false);

  process.env.ADMIN_PASSWORD = "a-long-test-password";
  assert.equal((await verifyAdminLogin("owner@example.com", "wrong-password!!")).ok, false);
  assert.equal((await verifyAdminLogin("OWNER@example.com", "a-long-test-password")).ok, true);
  const saved = await getSavedAdminCredentials();
  assert.ok(saved);
  assert.notEqual(saved.password, "a-long-test-password");
  assert.match(saved.password, /^scrypt/);
  const raw = fs.readFileSync(path.join(process.env.LK_DATA_DIR, "admin-credentials.json"), "utf8");
  assert.equal(raw.includes("a-long-test-password"), false);

  delete process.env.ADMIN_EMAIL;
  delete process.env.ADMIN_PASSWORD;
  assert.equal((await verifyAdminLogin("owner@example.com", "a-long-test-password")).ok, true);
});

test("password hashes: plain-text stored passwords are never accepted", () => {
  const { hashPassword, verifyPassword } = require("@/lib/password");
  const h = hashPassword("correct horse battery");
  assert.equal(verifyPassword("correct horse battery", h), true);
  assert.equal(verifyPassword("wrong", h), false);
  assert.equal(verifyPassword("admin123", "admin123"), false);
});

test("session secret: production without SESSION_SECRET fails closed; tokens verify and resist tampering", () => {
  const session = require("@/lib/session");
  const prevEnv = process.env.NODE_ENV;
  const prevSecret = process.env.SESSION_SECRET;
  try {
    process.env.NODE_ENV = "production";
    delete process.env.SESSION_SECRET;
    session._resetSessionSecretCache();
    assert.throws(() => session.createToken("admin", "a@b.c", "a@b.c"), /SESSION_SECRET/);
    assert.equal(session.verifyToken("x.y"), null);

    process.env.SESSION_SECRET = "s".repeat(16); // too short
    session._resetSessionSecretCache();
    assert.throws(() => session.createToken("admin", "a@b.c", "a@b.c"), /SESSION_SECRET/);

    process.env.SESSION_SECRET = "k".repeat(40);
    session._resetSessionSecretCache();
    const tok = session.createToken("admin", "a@b.c", "a@b.c");
    assert.equal(session.verifyToken(tok)?.sub, "a@b.c");
    const [body, sig] = tok.split(".");
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url").toString()), role: "admin", sub: "evil" })).toString("base64url");
    assert.equal(session.verifyToken(`${forged}.${sig}`), null);
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = prevSecret;
    session._resetSessionSecretCache();
  }
});

test("OAuth state check", () => {
  const { oauthStateMatches } = require("@/lib/session");
  const s = "abcdefghijklmnopqrstuvwxyz012345";
  assert.equal(oauthStateMatches(s, s), true);
  assert.equal(oauthStateMatches(s, s + "x"), false);
  assert.equal(oauthStateMatches(undefined, s), false);
  assert.equal(oauthStateMatches("short", "short"), false);
});

test("rate limit key uses the right-most trusted proxy hop, not the spoofable first entry", () => {
  const { clientIp } = require("@/lib/rate-limit");
  const req = (h) => ({ headers: { get: (k) => h[k.toLowerCase()] ?? null } });
  delete process.env.TRUSTED_PROXY_HOPS;
  assert.equal(clientIp(req({ "x-forwarded-for": "6.6.6.6, 203.0.113.7" })), "203.0.113.7");
  process.env.TRUSTED_PROXY_HOPS = "2";
  assert.equal(clientIp(req({ "x-forwarded-for": "6.6.6.6, 203.0.113.7, 10.0.0.1" })), "203.0.113.7");
  delete process.env.TRUSTED_PROXY_HOPS;
  // HIGH-2: x-real-ip is only believed when TRUST_X_REAL_IP=1 (see tests/regression-security.test.cjs)
  process.env.TRUST_X_REAL_IP = "1";
  assert.equal(clientIp(req({ "x-real-ip": "198.51.100.2", "x-forwarded-for": "6.6.6.6" })), "198.51.100.2");
  delete process.env.TRUST_X_REAL_IP;
});

test("uploads: type from magic bytes; SVG, HTML and oversized files are rejected", () => {
  const { validateUpload, MAX_IMAGE_BYTES } = require("@/lib/upload-validate");
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  assert.equal(validateUpload(png).ok, true);
  assert.equal(validateUpload(png).type.ext, ".png");
  assert.equal(validateUpload(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')).ok, false);
  assert.equal(validateUpload(Buffer.from("<html><script>x</script></html>")).ok, false);
  const big = Buffer.alloc(MAX_IMAGE_BYTES + 1);
  png.copy(big);
  assert.equal(validateUpload(big).status, 413);
});
