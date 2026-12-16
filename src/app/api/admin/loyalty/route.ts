import { NextRequest, NextResponse } from "next/server";
import { adjustPetals, getLoyaltySettings, ledgerFor, listWallets, loyaltyStats, saveLoyaltySettings, getWallet } from "@/lib/loyalty";
import { actorFrom, logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const phone = req.nextUrl.searchParams.get("phone");
  if (phone) return NextResponse.json({ success: true, wallet: await getWallet(phone), ledger: await ledgerFor(phone, 100) });
  return NextResponse.json({ success: true, settings: await getLoyaltySettings(), stats: await loyaltyStats(), wallets: (await listWallets()).slice(0, 500) });
}

export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    if (b.action === "settings") {
      const s = await saveLoyaltySettings(b.settings || {});
      await logAudit(req, "Updated Zuhi Petals settings", `earn ${s.earnPer100}/₹100, ${s.enabled ? "on" : "off"}`);
      return NextResponse.json({ success: true, settings: s });
    }
    if (b.action === "adjust") {
      const reason = String(b.reason || "").trim();
      if (reason.length < 3) return NextResponse.json({ success: false, error: "Add a reason (shown in her history)." }, { status: 400 });
      const w = await adjustPetals(String(b.phone), Number(b.delta), reason, actorFrom(req).actor);
      await logAudit(req, "Adjusted petals", `+${w.phone}: ${b.delta > 0 ? "+" : ""}${b.delta} (${reason})`);
      return NextResponse.json({ success: true, wallet: w });
    }
    return NextResponse.json({ success: false, error: "Unknown action" }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 400 });
  }
}
