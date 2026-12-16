import { NextRequest, NextResponse } from "next/server";
import { verifyDigitechzoSignature } from "@/lib/whatsapp";
import { handleGatewayMessage } from "@/lib/wa-inbound";

export const dynamic = "force-dynamic";

/**
 * POST: incoming messages from the Digitechzo gateway (set this address on the device's Webhook tab).
 * Only requests signed with DIGITECHZO_WEBHOOK_SECRET are accepted.
 */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!verifyDigitechzoSignature(raw, req.headers.get("x-gateway-signature"))) {
    return new NextResponse("Invalid signature", { status: 401 });
  }
  try {
    const event = req.headers.get("x-gateway-event");
    const b = JSON.parse(raw);
    if ((!event || event === "message") && b?.isGroup !== true && typeof b?.message === "string") {
      await handleGatewayMessage({ from: String(b.from || ""), message: b.message, name: b.name, messageId: b.messageId });
    }
  } catch (e: any) {
    console.warn("Digitechzo webhook:", e?.message);
  }
  return NextResponse.json({ received: true });
}
