import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { upsertContact } from "@/lib/contacts";
import {
  addNotifyRequest,
  listNotifyRequests,
  deleteNotifyRequest,
  fireBackInStock,
} from "@/lib/automations";
import { getProductBySlugFromDb, getProductByIdFromDb } from "@/lib/products-store";
import { normalizeIndianNumber } from "@/lib/whatsapp";
import { requireAdmin } from "@/lib/admin-guard";
import { readJsonObject } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * POST /api/notify-me
 * Registers a customer for "Notify Me When Available" restock notification.
 * Supports:
 * - A specific pack size (variantSize), or any pack
 * - Channel: WhatsApp, Email, or Both
 * - Immediate validation & contact upsert
 */
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "notify-me", 20, 60 * 60_000);
  if (limited) return limited;

  try {
    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const b = parsed.body;

    // Check if this is an admin manual trigger action
    if (b?.action === "fire") {
      const denied = await requireAdmin(req, "marketing");
      if (denied) return denied;
      const productId = String(b.productId || "");
      const variant = b.variantSize ? String(b.variantSize) : undefined;
      const res = await fireBackInStock(productId, variant);
      return NextResponse.json({ success: true, ...res });
    }

    if (b?.consent !== true) {
      return NextResponse.json(
        { success: false, error: "Please tick the consent box to receive restock alerts." },
        { status: 400 }
      );
    }

    if ((b?.phone !== undefined && typeof b.phone !== "string") || (b?.email !== undefined && typeof b.email !== "string")) {
      return NextResponse.json({ success: false, error: "Please enter a valid WhatsApp number or email address." }, { status: 400 });
    }
    const rawPhone = String(b?.phone || "").trim().slice(0, 20);
    const rawEmail = String(b?.email || "").trim().toLowerCase();
    if (rawEmail.length > 254) {
      return NextResponse.json({ success: false, error: "Please enter a valid email address." }, { status: 400 });
    }
    const method: "whatsapp" | "email" | "both" =
      b?.method === "email" || b?.method === "both" || b?.method === "whatsapp"
        ? b.method
        : rawPhone && rawEmail
        ? "both"
        : rawEmail
        ? "email"
        : "whatsapp";

    let phone: string | undefined = undefined;
    let email: string | undefined = undefined;

    // Validate WhatsApp number
    if (method === "whatsapp" || method === "both") {
      const norm = normalizeIndianNumber(rawPhone);
      if (!norm || norm.length < 10) {
        return NextResponse.json(
          { success: false, error: "Please enter a valid 10-digit WhatsApp number." },
          { status: 400 }
        );
      }
      phone = norm;
    }

    // Validate Email address
    if (method === "email" || method === "both") {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!rawEmail || !emailRegex.test(rawEmail)) {
        return NextResponse.json(
          { success: false, error: "Please enter a valid email address." },
          { status: 400 }
        );
      }
      email = rawEmail;
    }

    if (!phone && !email) {
      return NextResponse.json(
        { success: false, error: "Please provide either a WhatsApp number or Email address." },
        { status: 400 }
      );
    }

    // Resolve product
    let product = b.productSlug ? await getProductBySlugFromDb(String(b.productSlug)) : null;
    if (!product && b.productId) {
      product = await getProductByIdFromDb(String(b.productId));
    }

    if (!product) {
      return NextResponse.json({ success: false, error: "Product not found" }, { status: 404 });
    }

    const variantSize = b.variantSize ? String(b.variantSize).trim().slice(0, 40) : undefined;
    if (variantSize && product.variants?.length && !product.variants.some((v) => v.size === variantSize)) {
      return NextResponse.json({ success: false, error: "Unknown pack size" }, { status: 400 });
    }
    const name = String(b.name || "").trim().slice(0, 80);

    // If phone is provided, add or update contact
    if (phone) {
      await upsertContact({
        phone,
        name: name || undefined,
        email: email || undefined,
        optIn: true,
        source: "notify-me",
      }).catch(() => {});
    }

    await addNotifyRequest({
      phone,
      email,
      name,
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      shade: variantSize || "Standard",
      variantSize,
      method,
      consent: true,
    });

    return NextResponse.json({
      success: true,
      message: `You're on the list! We'll alert you on ${
        method === "both" ? "WhatsApp and Email" : method === "email" ? "Email" : "WhatsApp"
      } the moment ${variantSize ? `${product.name} (${variantSize})` : product.name} is back in stock.`,
      productName: product.name,
      variantSize,
      method,
    });
  } catch (err: any) {
    console.error("notify-me POST error:", err);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

/**
 * GET /api/notify-me
 * Returns all active waiting restock requests (for admin management)
 */
export async function GET(req: NextRequest) {
  // Contains customer phones/emails: admin only (middleware also blocks public GET).
  const denied = await requireAdmin(req, "marketing");
  if (denied) return denied;
  try {
    const list = await listNotifyRequests();
    // Return sorted newest first
    const sorted = [...list].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
    return NextResponse.json({ success: true, count: sorted.length, requests: sorted });
  } catch (err: any) {
    console.error("notify-me GET error:", err);
    return NextResponse.json({ success: false, error: "Could not load the list." }, { status: 500 });
  }
}

/**
 * DELETE /api/notify-me?id=...
 * Clears a specific notify request
 */
export async function DELETE(req: NextRequest) {
  try {
    const denied = await requireAdmin(req, "marketing");
    if (denied) return denied;
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ success: false, error: "Missing id" }, { status: 400 });

    await deleteNotifyRequest(id);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("notify-me DELETE error:", err);
    return NextResponse.json({ success: false, error: "Could not delete the request." }, { status: 500 });
  }
}
