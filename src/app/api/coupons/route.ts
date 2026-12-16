import { NextRequest, NextResponse } from "next/server";
import {
  getAllCouponsFromDb,
  addCouponToDb,
  updateCouponInDb,
  deleteCouponFromDb,
  validateCouponInDb,
} from "@/lib/coupons-store";
import { parseCartLines, resolveLines } from "@/lib/pricing";
import { getAdminSession } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";
import { checkPersonalCoupon, isPersonalCoupon } from "@/lib/loyalty";

export const dynamic = "force-dynamic";

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Validates a coupon against a cart. When `items` ("id:qty:weight,id:qty,...") is supplied the discount is computed
 * from real server prices (and category rules apply); otherwise only the given subtotal is used.
 */
async function validateForCart(code: string, subtotal: number, itemsParam: string | null | undefined) {
  if (itemsParam) {
    const lines = parseCartLines(
      itemsParam
        .split(",")
        .map((part) => {
          const [id, qty, ...weight] = part.split(":");
          return {
            id: safeDecode(id || ""),
            quantity: Number(qty),
            weight: weight.length ? safeDecode(weight.join(":")) : undefined,
          };
        })
    );
    if (lines) {
      const resolved = await resolveLines(lines);
      if (resolved.ok) {
        const realSubtotal = resolved.items.reduce((sum, l) => sum + l.lineTotal, 0);
        return validateCouponInDb(
          code,
          realSubtotal,
          resolved.items.map((l) => ({ categorySlug: l.categorySlug, lineTotal: l.lineTotal }))
        );
      }
    }
  }
  return validateCouponInDb(code, subtotal);
}

// GET /api/coupons?code=...&subtotal=...&items=... -> validate a code; without code: list coupons
// (customers only see Active coupons; admins see everything)
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code");
    const subtotalStr = searchParams.get("subtotal");

    if (code) {
      const limited = rateLimit(req, "coupon-check", 60, 10 * 60_000);
      if (limited) return limited;

      const subtotal = subtotalStr ? Number(subtotalStr) : 0;
      // Personal codes (ZP-/REF-) follow the same owner / first-order rules as the final order
      const phone = searchParams.get("phone") || "";
      if (isPersonalCoupon(code) && phone.replace(/\D/g, "").length >= 10) {
        const personalError = await checkPersonalCoupon(code, phone);
        if (personalError) return NextResponse.json({ success: false, valid: false, discount: 0, error: personalError });
      }
      const result = await validateForCart(code, subtotal, searchParams.get("items"));
      return NextResponse.json({
        success: result.valid,
        valid: result.valid,
        discount: result.discount,
        coupon: result.coupon,
        error: result.error,
      });
    }

    const all = await getAllCouponsFromDb();
    const forcePublic = searchParams.get("public") === "1";
    // Personal codes (Zuhi Petals ZP-…, referral REF-…) work at checkout but are never listed publicly
    const coupons =
      getAdminSession(req) && !forcePublic
        ? all
        : all.filter((c) => c.status === "Active" && !isPersonalCoupon(c.code));
    return NextResponse.json({ success: true, coupons });
  } catch (error: any) {
    console.error("GET /api/coupons error:", error);
    return NextResponse.json({ success: false, error: "Could not check the coupon." }, { status: 500 });
  }
}

// POST /api/coupons -> validate a coupon (public) OR add a new coupon (admin only)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // If validating code
    if (body.action === "validate") {
      const result = await validateCouponInDb(body.code, Number(body.subtotal) || 0);
      return NextResponse.json({
        success: result.valid,
        valid: result.valid,
        discount: result.discount,
        coupon: result.coupon,
        error: result.error,
      });
    }

    if (!getAdminSession(req)) {
      return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
    }

    // Creating new coupon
    const result = await addCouponToDb({
      code: body.code,
      description: body.description,
      discountType: body.discountType,
      discountValue: body.discountValue,
      minOrderValue: body.minOrderValue,
      maxDiscount: body.maxDiscount,
      expiresAt: body.expiresAt,
      status: body.status || "Active",
    });

    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, coupon: result.coupon }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/coupons error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// PUT /api/coupons -> Update coupon status or details
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ success: false, error: "Coupon ID is required." }, { status: 400 });
    }

    const updated = await updateCouponInDb(body.id, body);
    if (!updated) {
      return NextResponse.json({ success: false, error: "Coupon not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, coupon: updated });
  } catch (error: any) {
    console.error("PUT /api/coupons error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// DELETE /api/coupons?id=... -> Delete coupon
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "Coupon ID is required." }, { status: 400 });
    }

    const deleted = await deleteCouponFromDb(id);
    if (!deleted) {
      return NextResponse.json({ success: false, error: "Coupon not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Coupon deleted successfully." });
  } catch (error: any) {
    console.error("DELETE /api/coupons error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
