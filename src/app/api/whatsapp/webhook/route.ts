import { NextRequest, NextResponse } from "next/server";
import { verifyWhatsAppSignature, sendWhatsAppText } from "@/lib/whatsapp";
import { addMessageToDb } from "@/lib/messages-store";
import { getContact, saveContact, setOptOut } from "@/lib/contacts";
import { applyDeliveryStatus } from "@/lib/automations";
import { logAudit } from "@/lib/audit";
import { STOP_WORDS, START_WORDS, STOP_REPLY, START_REPLY } from "@/lib/wa-inbound";

export const dynamic = "force-dynamic";

// "cancel" alone usually means "cancel my order", so it is NOT an opt-out word (see wa-inbound STOP_WORDS)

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
            await sendWhatsAppText(from, STOP_REPLY()).catch(() => {});
            continue;
          }
          if (START_WORDS.includes(word)) {
            await setOptOut(from, false, "whatsapp");
            await logAudit({ actor: `+${from}`, role: "customer" }, "Opted back in to WhatsApp (START)");
            await sendWhatsAppText(from, START_REPLY()).catch(() => {});
            continue;
          }
          // Every other message lands in Admin → Inquiries so the team can reply.
          await addMessageToDb({
            name: contact?.profile?.name || "WhatsApp customer",
            email: "via-whatsapp@example.invalid", // placeholder: messages-store requires an email
            phone: from ? `+${from}` : "",
            topic: "WhatsApp",
            message: text.slice(0, 2000),
          }).catch(() => {});
        }
      }
    }
  } catch (e) {
    console.warn("WhatsApp webhook parse error", e);
  }
  return NextResponse.json({ received: true });
}
