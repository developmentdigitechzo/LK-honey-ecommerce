import { NextRequest, NextResponse } from "next/server";
import { getStoreSettingsFromDb, updateStoreSettingsInDb } from "@/lib/store-settings";
import { getAdminSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const PRIVATE_KEYS = ["smtpHost", "smtpPort", "smtpUser", "smtpPass"] as const;

// GET /api/settings -> public store info + shipping tiers. SMTP details are never sent to non-admins,
// and the SMTP password is never sent to anyone (admins only learn whether one is saved).
export async function GET(req: NextRequest) {
  try {
    const settings: Record<string, any> = { ...(await getStoreSettingsFromDb()) };
    const isAdmin = !!getAdminSession(req);

    if (isAdmin) {
      settings.smtpPassSet = !!settings.smtpPass;
      settings.smtpPass = "";
    } else {
      for (const key of PRIVATE_KEYS) delete settings[key];
    }

    return NextResponse.json({ success: true, settings });
  } catch (error: any) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch store settings" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const candidate: Record<string, any> = {
      storeName: body.storeName,
      storeEmail: body.storeEmail,
      storePhone: body.storePhone,
      storeAddress: body.storeAddress,
      shopTimings: body.shopTimings,
      smtpHost: body.smtpHost,
      smtpPort: body.smtpPort ? Number(body.smtpPort) : undefined,
      smtpUser: body.smtpUser,
      // blank = keep the saved password
      smtpPass: typeof body.smtpPass === "string" && body.smtpPass.trim() ? body.smtpPass : undefined,
      senderName: body.senderName,
      tier1MaxAmount: body.tier1MaxAmount !== undefined ? Number(body.tier1MaxAmount) : undefined,
      tier1DeliveryFee: body.tier1DeliveryFee !== undefined ? Number(body.tier1DeliveryFee) : undefined,
      tier2MaxAmount: body.tier2MaxAmount !== undefined ? Number(body.tier2MaxAmount) : undefined,
      tier2DeliveryFee: body.tier2DeliveryFee !== undefined ? Number(body.tier2DeliveryFee) : undefined,
      freeShippingMinAmount: body.freeShippingMinAmount !== undefined ? Number(body.freeShippingMinAmount) : undefined,
      tier3DeliveryFee: body.tier3DeliveryFee !== undefined ? Math.max(0, Number(body.tier3DeliveryFee) || 0) : undefined,
      tnTier1MaxHijabs: body.tnTier1MaxHijabs !== undefined ? Math.max(1, Math.floor(Number(body.tnTier1MaxHijabs) || 3)) : undefined,
      tnTier1Fee: body.tnTier1Fee !== undefined ? Math.max(0, Number(body.tnTier1Fee) || 0) : undefined,
      tnTier2MaxHijabs: body.tnTier2MaxHijabs !== undefined ? Math.max(2, Math.floor(Number(body.tnTier2MaxHijabs) || 6)) : undefined,
      tnTier2Fee: body.tnTier2Fee !== undefined ? Math.max(0, Number(body.tnTier2Fee) || 0) : undefined,
      tnTier3Fee: body.tnTier3Fee !== undefined ? Math.max(0, Number(body.tnTier3Fee) || 0) : undefined,
      tnUpTo4Fee: body.tnUpTo4Fee !== undefined ? Math.max(0, Number(body.tnUpTo4Fee) || 0) : undefined,
      tnAbove4Fee: body.tnAbove4Fee !== undefined ? Math.max(0, Number(body.tnAbove4Fee) || 0) : undefined,
      tnDeliveryDays: typeof body.tnDeliveryDays === "string" && body.tnDeliveryDays.trim() ? body.tnDeliveryDays.trim().slice(0, 60) : undefined,
      otherTier1MaxHijabs: body.otherTier1MaxHijabs !== undefined ? Math.max(1, Math.floor(Number(body.otherTier1MaxHijabs) || 3)) : undefined,
      otherTier1Fee: body.otherTier1Fee !== undefined ? Math.max(0, Number(body.otherTier1Fee) || 0) : undefined,
      otherTier2MaxHijabs: body.otherTier2MaxHijabs !== undefined ? Math.max(2, Math.floor(Number(body.otherTier2MaxHijabs) || 6)) : undefined,
      otherTier2Fee: body.otherTier2Fee !== undefined ? Math.max(0, Number(body.otherTier2Fee) || 0) : undefined,
      otherTier3Fee: body.otherTier3Fee !== undefined ? Math.max(0, Number(body.otherTier3Fee) || 0) : undefined,
      otherStatesFee: body.otherStatesFee !== undefined ? Math.max(0, Number(body.otherStatesFee) || 0) : undefined,
      otherStatesCourier: typeof body.otherStatesCourier === "string" && body.otherStatesCourier.trim() ? body.otherStatesCourier.trim().slice(0, 60) : undefined,
      otherStatesDeliveryDays: typeof body.otherStatesDeliveryDays === "string" && body.otherStatesDeliveryDays.trim() ? body.otherStatesDeliveryDays.trim().slice(0, 60) : undefined,
      freeShippingMinHijabs: body.freeShippingMinHijabs !== undefined ? Math.max(1, Math.floor(Number(body.freeShippingMinHijabs) || 10)) : undefined,
      handbagWeightUnits: body.handbagWeightUnits !== undefined ? Math.max(1, Math.floor(Number(body.handbagWeightUnits) || 4)) : undefined,
      promoFreeShippingEnabled: body.promoFreeShippingEnabled !== undefined ? Boolean(body.promoFreeShippingEnabled) : undefined,
      promoFreeShippingMinAmount: body.promoFreeShippingMinAmount !== undefined ? Math.max(0, Number(body.promoFreeShippingMinAmount) || 0) : undefined,
      promoFreeShippingEndDate: typeof body.promoFreeShippingEndDate === "string" ? body.promoFreeShippingEndDate.trim().slice(0, 20) : undefined,
      promoFreeShippingBannerEnabled: body.promoFreeShippingBannerEnabled !== undefined ? Boolean(body.promoFreeShippingBannerEnabled) : undefined,
      promoFreeShippingBannerText: typeof body.promoFreeShippingBannerText === "string" ? body.promoFreeShippingBannerText.trim().slice(0, 220) : undefined,
    };
    const updates = Object.fromEntries(Object.entries(candidate).filter(([, v]) => v !== undefined));
    const saved: Record<string, any> = { ...(await updateStoreSettingsInDb(updates)) };
    saved.smtpPassSet = !!saved.smtpPass;
    saved.smtpPass = "";
    const settings = saved;
    return NextResponse.json({ success: true, settings });
  } catch (error: any) {
    console.error("POST /api/settings error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update store settings" },
      { status: 500 }
    );
  }
}
