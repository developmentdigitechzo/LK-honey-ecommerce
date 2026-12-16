/**
 * Node-only part of the instrumentation hook: the WhatsApp automation worker (every minute).
 * Kept in its own file so the Edge bundle never sees web-push / crypto.
 * Disable with AUTOMATION_TICKER=off (e.g. when a cron job calls /api/cron/whatsapp instead).
 */
import { runQueue } from "./lib/automations";

const g = globalThis as any;
if (process.env.AUTOMATION_TICKER !== "off" && !g.__zuhiTicker) {
  const everyMs = Math.max(60_000, Number(process.env.AUTOMATION_INTERVAL_MS || 60_000)); // payment reminders are due after 5 minutes
  const tick = async () => {
    try {
      const r = await runQueue();
      if (r.processed) console.log("[automations]", JSON.stringify(r));
    } catch (e: any) {
      console.error("[automations] worker error:", e?.message);
    }
  };
  g.__zuhiTicker = setInterval(tick, everyMs);
  setTimeout(tick, 20_000);
}
