import { NextRequest, NextResponse } from "next/server";
import { verifyWhatsAppSignature, sendWhatsAppText } from "@/lib/whatsapp";
import { addMessageToDb } from "@/lib/messages-store";
import { getContact, saveContact, setOptOut } from "@/lib/contacts";
import { applyDeliveryStatus } from "@/lib/automations";
import { logAudit } from "@/lib/audit";
import { handleInbound } from "@/lib/ai-bot";

export const dynamic = "force-dynamic";

// "cancel" alone usually means "cancel my order", so it is NOT an opt-out word
const STOP_WORDS = ["stop", "unsubscribe", "stop all", "stop messages"];
const START_WORDS = ["start", "subscribe", "unstop"];

// GET: Meta webhook verification handshake
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const verify = process.env.WHATSAPP_VERIFY_TOKEN;
  if (verify && sp.get("hub.mode") === "subscribe" && sp.get("hub.verify_token") === verify) {
    return new NextResponse(sp.get("hub.challenge") || "", { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

/**
 * POST: events from WhatsApp Cloud API
 *  - delivery receipts (sent / delivered / read / failed) → shown per automation in the admin panel
 *  - "STOP" / "START" replies → opt-out / opt-in, confirmed to the customer
 *  - any other message → saved to Admin → Inquiries so the team can reply
 */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!verifyWhatsAppSignature(raw, req.headers.get("x-hub-signature-256"))) {
    return new NextResponse("Invalid signature", { status: 401 });
  }
  try {
    const body = JSON.parse(raw);
    for (const entry of body?.entry || []) {
      for (const change of entry?.changes || []) {
        const value = change?.value;
        for (const s of value?.statuses || []) {
          if (s?.id && s?.status) await applyDeliveryStatus(s.id, s.status).catch(() => {});
        }
        const contact = value?.contacts?.[0];
        for (const m of value?.messages || []) {
          const from = String(m?.from || "");
          const text = String(m?.text?.body || m?.button?.text || m?.interactive?.button_reply?.title || `[${m?.type} message]`);
          const word = text.trim().toLowerCase();

          const c = await getContact(from).catch(() => null);
          if (c) await saveContact({ ...c, lastInboundAt: new Date().toISOString() }).catch(() => {});

          if (STOP_WORDS.includes(word)) {
            await setOptOut(from, true, "whatsapp");
            await logAudit({ actor: `+${from}`, role: "customer" }, "Opted out of WhatsApp (STOP)");
            await sendWhatsAppText(from, "You are unsubscribed from Zuhi Hijabs offers. Reply START anytime to join again.").catch(() => {});
            continue;
          }
          if (START_WORDS.includes(word)) {
            await setOptOut(from, false, "whatsapp");
            await logAudit({ actor: `+${from}`, role: "customer" }, "Opted back in to WhatsApp (START)");
            await sendWhatsAppText(from, "Welcome back to the Zuhi circle! You will hear about new drops and offers again.").catch(() => {});
            continue;
          }
          // AI assistant answers what it safely can; everything else lands in Admin → Inquiries
          const bot = m?.type === "text" ? await handleInbound(from, text, contact?.profile?.name).catch(() => ({ handled: false, handoff: true })) : { handled: false, handoff: true };
          if (!bot.handled || bot.handoff) {
            await addMessageToDb({
              name: contact?.profile?.name || "WhatsApp customer",
              email: "via-whatsapp@zuhihijabs.in",
              phone: from ? `+${from}` : "",
              topic: bot.handoff && bot.handled ? "WhatsApp – needs a person" : "WhatsApp",
              message: text.slice(0, 2000),
            }).catch(() => {});
          }
        }
      }
    }
  } catch (e) {
    console.warn("WhatsApp webhook parse error", e);
  }
  return NextResponse.json({ received: true });
}
