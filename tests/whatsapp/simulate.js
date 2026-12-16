/**
 * Pretends a customer sent a WhatsApp message to the store, against the LOCAL website.
 *   node tests/whatsapp/simulate.js 7810028504 track
 *   node tests/whatsapp/simulate.js 7810028504 chiffon
 * The website then replies to that number through Digitechzo (a real message, unless WHATSAPP_DRY_RUN=true).
 * Needs the local website running and DIGITECHZO_WEBHOOK_SECRET in .env.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const env = {};
for (const l of fs.readFileSync(path.join(__dirname, "..", "..", ".env"), "utf8").replace(/^\uFEFF/, "").split(/\r?\n/)) {
  const m = l.match(/^\s*([A-Z0-9_]+)\s*=(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
}
const [number, ...words] = process.argv.slice(2);
if (!number || !words.length) throw new Error("Usage: node tests/whatsapp/simulate.js <10-digit number> <message>");
if (!env.DIGITECHZO_WEBHOOK_SECRET) throw new Error("Add DIGITECHZO_WEBHOOK_SECRET=any-long-text to .env, then restart the website.");

const raw = JSON.stringify({ message: words.join(" "), from: number.length === 10 ? `91${number}` : number, name: "Local test", isGroup: false, messageId: crypto.randomBytes(8).toString("hex"), type: "text", device: env.DIGITECHZO_DEVICE });
const signature = "sha256=" + crypto.createHmac("sha256", env.DIGITECHZO_WEBHOOK_SECRET).update(raw).digest("hex");
fetch("http://localhost:3000/api/whatsapp/digitechzo", { method: "POST", headers: { "content-type": "application/json", "x-gateway-event": "message", "x-gateway-signature": signature }, body: raw })
  .then(async (r) => console.log(r.status, await r.text()))
  .catch(() => console.log("The local website is not running (http://localhost:3000)."));
