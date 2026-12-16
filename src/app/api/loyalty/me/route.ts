import { NextRequest, NextResponse } from "next/server";
import { getCustomerSession } from "@/lib/session";
import { getCustomerByIdFromDb } from "@/lib/customers-store";
import { ensureReferralCode, getLoyaltySettings, getWallet, ledgerFor, redeemPetals, setBirthday, tierFor } from "@/lib/loyalty";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

async function me(req: NextRequest) {
  const s = getCustomerSession(req);
  if (!s) return null;
  return getCustomerByIdFromDb(s.sub);
}

// GET – the signed-in customer's Zuhi Petals wallet
export async function GET(req: NextRequest) {
  const c = await me(req);
  if (!c) return NextResponse.json({ success: false, error: "Please log in." }, { status: 401 });
  const settings = await getLoyaltySettings();
  if (!settings.enabled) return NextResponse.json({ success: true, enabled: false });
  if (!c.phone) return NextResponse.json({ success: true, enabled: true, needsPhone: true });
  const w = await getWallet(c.phone, { create: true, name: c.name });
  if (!w) return NextResponse.json({ success: true, enabled: true, needsPhone: true });
  const referralCode = await ensureReferralCode(w);
  const tier = tierFor(w.lifetimeSpend, settings);
  const next = settings.tiers.find((t) => t.minSpend > w.lifetimeSpend);
  return NextResponse.json({
    success: true,
    enabled: true,
    wallet: { balance: w.balance, lifetimePetals: w.lifetimePetals, birthday: w.birthday, referralCode },
    tier: { name: tier.name, multiplier: tier.multiplier, next: next ? { name: next.name, minSpend: next.minSpend, needed: Math.max(0, next.minSpend - w.lifetimeSpend) } : null },
    rules: {
      earnPer100: settings.earnPer100,
      petalValue: settings.petalValue,
      minRedeem: settings.minRedeem,
      maxRedeemPercent: settings.maxRedeemPercent,
      birthdayPetals: settings.birthdayPetals,
      referral: settings.referral,
    },
    history: (await ledgerFor(c.phone, 15)).map(({ delta, reason, at, kind }) => ({ delta, reason, at, kind })),
  });
}

// POST { action: "redeem", petals } | { action: "birthday", date: "MM-DD" }
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "loyalty-me", 20, 60 * 60_000);
  if (limited) return limited;
  const c = await me(req);
  if (!c) return NextResponse.json({ success: false, error: "Please log in." }, { status: 401 });
  if (!c.phone) return NextResponse.json({ success: false, error: "Add your mobile number to your profile first." }, { status: 400 });
  try {
    const b = await req.json();
    if (b.action === "redeem") {
      const r = await redeemPetals(c.phone, Number(b.petals));
      return NextResponse.json({ success: true, coupon: { code: r.code, value: r.value, minOrder: r.minOrder, expiresAt: r.expiresAt }, balance: r.wallet.balance });
    }
    if (b.action === "birthday") {
      const w = await setBirthday(c.phone, String(b.date || ""));
      return NextResponse.json({ success: true, birthday: w.birthday });
    }
    return NextResponse.json({ success: false, error: "Unknown action" }, { status: 400 });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 400 });
  }
}
