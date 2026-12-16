import { NextRequest, NextResponse } from "next/server";
import {
  getAllCouponsFromDb,
  addCouponToDb,
  updateCouponInDb,
  deleteCouponFromDb,
  validateCouponInDb,
  CouponInputError,
} from "@/lib/coupons-store";
import { parseCartLines, resolveLines } from "@/lib/pricing";
import { rateLimit } from "@/lib/rate-limit";
import { getVerifiedAdmin, requireAdmin, roleAllows } from "@/lib/admin-guard";
import { roleOf } from "@/lib/permissions";
import { readJsonObject } from "@/lib/http";
import { logAudit } from "@/lib/audit";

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
async function validateForCart(code: string, subtotal: number, itemsParam: string | null | undefined, customer?: { phone?: string; email?: string }) {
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
          resolved.items.map((l) => ({ categorySlug: l.categorySlug, lineTotal: l.lineTotal })),
          customer
        );
      }
    }
  }
  return validateCouponInDb(code, subtotal, undefined, customer);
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
      const phone = searchParams.get("phone") || undefined;
      const email = searchParams.get("email") || undefined;
      const result = await validateForCart(code, subtotal, searchParams.get("items"), { phone, email });
      return NextResponse.json({
        success: result.valid,
        valid: result.valid,
        discount: result.discount,
        coupon: publicCoupon(result.coupon),
        error: result.error,
      });
    }

    const all = await getAllCouponsFromDb();
    const forcePublic = searchParams.get("public") === "1";
    const admin = forcePublic ? null : await getVerifiedAdmin(req);
    const isMarketingAdmin = !!admin && roleAllows(roleOf(admin.adminRole), "marketing", "GET");
    // Visitors only see active, unexpired coupons the admin chose to show on the site (showOnSite),
    // without usage counters. Private codes (staff, influencer, one-off) are never listed.
    const coupons = isMarketingAdmin
        ? all
        : all
            .filter((c) => c.showOnSite === true)
            .filter((c) => c.status === "Active" && (!c.expiresAt || new Date(c.expiresAt).getTime() > Date.now()))
            .filter((c) => !c.usageLimit || (c.usedCount || 0) < c.usageLimit)
            .map(({ usedCount: _u, usageLimit: _l, perCustomerLimit: _p, ...rest }) => rest);
    return NextResponse.json({ success: true, coupons });
  } catch (error: any) {
    console.error("GET /api/coupons error:", error);
    return NextResponse.json({ success: false, error: "Could not check the coupon." }, { status: 500 });
  }
}

// POST /api/coupons -> validate a coupon (public) OR add a new coupon (admin only)
export async function POST(req: NextRequest) {
  try {
    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const body = parsed.body;

    // If validating code
    if (body.action === "validate") {
      const limited = rateLimit(req, "coupon-check", 60, 10 * 60_000);
      if (limited) return limited;
      const itemsParam = Array.isArray(body.items)
        ? body.items.map((i: any) => `${encodeURIComponent(String(i?.id || ""))}:${Number(i?.quantity) || 0}${i?.weight ? `:${encodeURIComponent(String(i.weight))}` : ""}`).join(",")
        : null;
      const result = await validateForCart(String(body.code || ""), Number(body.subtotal) || 0, itemsParam, {
        phone: typeof body.phone === "string" ? body.phone : undefined,
        email: typeof body.email === "string" ? body.email : undefined,
      });
      return NextResponse.json({
        success: result.valid,
        valid: result.valid,
        discount: result.discount,
        coupon: publicCoupon(result.coupon),
        error: result.error,
      });
    }

    if (body.action !== undefined && body.action !== "create") {
      return NextResponse.json({ success: false, error: "Unknown action." }, { status: 400 });
    }
    const denied = await requireAdmin(req, "marketing");
    if (denied) return denied;

    // Creating new coupon
    const result = await addCouponToDb({
      code: body.code,
      description: body.description,
      discountType: body.discountType,
      discountValue: body.discountValue,
      minOrderValue: body.minOrderValue,
      maxDiscount: body.maxDiscount,
      expiresAt: body.expiresAt,
      applicableCategories: Array.isArray(body.applicableCategories) ? body.applicableCategories : undefined,
      usageLimit: body.usageLimit,
      perCustomerLimit: body.perCustomerLimit,
      status: body.status || "Active",
      showOnSite: body.showOnSite === true,
      startsAt: typeof body.startsAt === "string" ? body.startsAt : undefined,
    });

    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 400 });
    }

    await logAudit(req, "Created coupon", `${result.coupon?.code}: ${couponSummary(result.coupon)}`);
    return NextResponse.json({ success: true, coupon: result.coupon }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/coupons error:", error);
    return NextResponse.json({ success: false, error: "Coupon request failed." }, { status: 500 });
  }
}

// PUT /api/coupons -> Update coupon status or details
export async function PUT(req: NextRequest) {
  try {
    const denied = await requireAdmin(req, "marketing");
    if (denied) return denied;
    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const body = parsed.body;
    if (!body.id) {
      return NextResponse.json({ success: false, error: "Coupon ID is required." }, { status: 400 });
    }

    let updated;
    try {
      updated = await updateCouponInDb(body.id, body);
    } catch (e: any) {
      if (e instanceof CouponInputError) return NextResponse.json({ success: false, error: e.message }, { status: 400 });
      throw e;
    }
    if (!updated) {
      return NextResponse.json({ success: false, error: "Coupon not found." }, { status: 404 });
    }
    await logAudit(req, "Updated coupon", `${updated.code}: ${couponSummary(updated)}, ${updated.status}`);

    return NextResponse.json({ success: true, coupon: updated });
  } catch (error: any) {
    console.error("PUT /api/coupons error:", error);
    return NextResponse.json({ success: false, error: "Coupon request failed." }, { status: 500 });
  }
}

// DELETE /api/coupons?id=... -> Delete coupon
export async function DELETE(req: NextRequest) {
  try {
    const denied = await requireAdmin(req, "marketing");
    if (denied) return denied;
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "Coupon ID is required." }, { status: 400 });
    }

    const before = (await getAllCouponsFromDb()).find((c) => c.id === id);
    const deleted = await deleteCouponFromDb(id);
    if (!deleted) {
      return NextResponse.json({ success: false, error: "Coupon not found." }, { status: 404 });
    }
    await logAudit(req, "Deleted coupon", before?.code || id);

    return NextResponse.json({ success: true, message: "Coupon deleted successfully." });
  } catch (error: any) {
    console.error("DELETE /api/coupons error:", error);
    return NextResponse.json({ success: false, error: "Coupon request failed." }, { status: 500 });
  }
}

function couponSummary(c?: { discountType: string; discountValue: number }) {
  return c ? (c.discountType === "percentage" ? `${c.discountValue}% off` : `₹${c.discountValue} off`) : "";
}

/** What a shopper may see about a coupon (no usage counts or limits). */
function publicCoupon(c?: { code: string; description?: string; discountType: string; discountValue: number; minOrderValue?: number; maxDiscount?: number; expiresAt?: string }) {
  if (!c) return undefined;
  return {
    code: c.code,
    description: c.description,
    discountType: c.discountType,
    discountValue: c.discountValue,
    minOrderValue: c.minOrderValue,
    maxDiscount: c.maxDiscount,
    expiresAt: c.expiresAt,
  };
}
