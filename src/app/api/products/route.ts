import { fireBackInStock } from "@/lib/automations";
import { onProductChanged } from "@/lib/engagement";
import { logAudit } from "@/lib/audit";
import { stockOf } from "@/lib/catalog";
import type { Product } from "@/types";
import { NextRequest, NextResponse } from "next/server";
import {
  getProductsFromDb,
  getProductByIdFromDb,
  addProductToDb,
  updateProductInDb,
  deleteProductFromDb,
  ProductConflictError,
} from "@/lib/products-store";
import { getVerifiedAdmin, requireAdmin } from "@/lib/admin-guard";
import { readJsonObject } from "@/lib/http";
import { withUsableImages } from "@/lib/product-images";
import { isDbBusyError } from "@/lib/db";
import { publicCacheHeaders, PRIVATE_NO_STORE } from "@/lib/http-cache";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const isAdmin = !!(await getVerifiedAdmin(req));
    const id = searchParams.get("id");
    // Admin reads skip the in-process cache (the editor needs the exact current row / updatedAt) and are never shared-cacheable.
    const readOpts = { fresh: isAdmin };
    const headers = isAdmin ? PRIVATE_NO_STORE : publicCacheHeaders(req, { sMaxAge: 30, swr: 120 });
    if (id) {
      const product = await getProductByIdFromDb(id, readOpts);
      // Unpublished/draft products are only visible to the admin
      if (!product || (!isAdmin && product.status !== "Published")) {
        return NextResponse.json({ success: false, error: "Product not found" }, { status: 404, headers: isAdmin ? PRIVATE_NO_STORE : undefined });
      }
      return NextResponse.json({ success: true, product: isAdmin ? product : withUsableImages(product) }, { headers });
    }

    // Visitors only ever get published products; admins can filter by any status
    const status = isAdmin ? searchParams.get("status") || undefined : "published";
    const products = await getProductsFromDb(status, readOpts);
    // Visitors only get photo paths that really exist (the storefront then never requests a missing file).
    return NextResponse.json({ success: true, products: isAdmin ? products : products.map((p) => withUsableImages(p)) }, { headers });
  } catch (err: any) {
    console.error("GET /api/products:", err);
    return NextResponse.json(
      { success: false, error: "Failed to fetch products" },
      { status: isDbBusyError(err) ? 503 : 500, headers: { "Cache-Control": "no-store", ...(isDbBusyError(err) ? { "Retry-After": "3" } : {}) } }
    );
  }
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req, "catalog");
  if (denied) return denied;
  try {
    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const body = parsed.body;

    if (typeof body.name !== "string" || !body.name.trim()) {
      return NextResponse.json(
        { success: false, error: "Product name is required" },
        { status: 400 }
      );
    }

    // Price 0 / empty is allowed: the product is shown as "enquiry only" and cannot be bought
    // (see lib/catalog.ts). Negative or non-numeric prices are rejected.
    const priceError = invalidPrices(body);
    if (priceError) {
      return NextResponse.json({ success: false, error: priceError }, { status: 400 });
    }

    if (Boolean(body.isFeatured)) {
      const all = await getProductsFromDb();
      const allFeatured = all.filter((p) => p.isFeatured);
      if (allFeatured.length >= 4) {
        return NextResponse.json(
          { success: false, error: "Maximum 4 featured products allowed. Please un-feature another product first." },
          { status: 400 }
        );
      }
    }

    const saved = await addProductToDb(body);
    logAudit(req, "Created product", saved.name).catch(() => {});

    return NextResponse.json({ success: true, product: saved });
  } catch (err: any) {
    const msg = String(err?.message || "");
    const userError = /required|already uses/i.test(msg);
    return NextResponse.json(
      { success: false, error: userError ? msg : "Failed to save product" },
      { status: userError ? 400 : 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  const denied = await requireAdmin(req, "catalog");
  if (denied) return denied;
  try {
    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const body = parsed.body;

    if (!body.id) {
      return NextResponse.json(
        { success: false, error: "Product ID is required for editing" },
        { status: 400 }
      );
    }

    if (body.isFeatured === true) {
      const all = await getProductsFromDb();
      const allFeatured = all.filter((p) => p.isFeatured && p.id !== body.id);
      if (allFeatured.length >= 4) {
        return NextResponse.json(
          { success: false, error: "Maximum 4 featured products allowed. Please un-feature another product first." },
          { status: 400 }
        );
      }
    }

    const priceError = invalidPrices(body);
    if (priceError) {
      return NextResponse.json({ success: false, error: priceError }, { status: 400 });
    }

    const before = await getProductByIdFromDb(body.id).catch(() => null);
    const updated = await updateProductInDb(body.id, body);
    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Product not found" },
        { status: 404 }
      );
    }
    // Back-in-stock alerts (WhatsApp & Email) for customers who asked to be notified
    if (before) {
      const packs = restockedPacks(before, updated);
      // one after another, so a request for "any pack" is sent once and then removed
      (async () => {
        for (const restocked of packs) await fireBackInStock(updated.id, restocked);
      })().catch((e) => console.error("Restock notify trigger error:", e));
    }
    // Wishlist alerts (price drop / back in stock)
    onProductChanged(before, updated).catch(() => {});
    logAudit(req, "Updated product", updated.name).catch(() => {});

    return NextResponse.json({ success: true, product: updated });
  } catch (err: any) {
    if (err instanceof ProductConflictError) {
      // optimistic concurrency: the product changed since the editor loaded it (send `updatedAt` back to opt in)
      return NextResponse.json({ success: false, error: err.message, code: "conflict" }, { status: 409 });
    }
    const msg = String(err?.message || "");
    const userError = /required|already uses/i.test(msg);
    if (!userError) console.error("PUT /api/products:", msg);
    return NextResponse.json(
      { success: false, error: userError ? msg : "Failed to update product" },
      { status: userError ? 400 : 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await requireAdmin(req, "catalog");
  if (denied) return denied;
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, error: "Product ID is required" },
        { status: 400 }
      );
    }

    const deleted = await deleteProductFromDb(id);
    logAudit(req, "Deleted product", id).catch(() => {});
    return NextResponse.json({ success: true, deleted });
  } catch (err: any) {
    console.error("DELETE /api/products:", err);
    return NextResponse.json(
      { success: false, error: "Failed to delete product" },
      { status: 500 }
    );
  }
}

function invalidPrices(body: any): string | null {
  const bad = (v: unknown) => v !== undefined && v !== null && v !== "" && (!Number.isFinite(Number(v)) || Number(v) < 0);
  if (bad(body?.price) || bad(body?.mrp)) return "Price must be a positive number (leave empty for enquiry-only).";
  if (Array.isArray(body?.variants)) {
    for (const v of body.variants) {
      if (bad(v?.price) || bad(v?.mrp)) return "Each pack price must be a positive number (leave empty for enquiry-only).";
      if (v?.stock !== undefined && v?.stock !== null && v?.stock !== "" && (!Number.isInteger(Number(v.stock)) || Number(v.stock) < 0)) {
        return "Stock must be a whole number (leave empty if you don't track stock).";
      }
    }
  }
  return null;
}

/** Pack sizes that went from sold out (0) to available; [undefined] for a product without packs. */
function restockedPacks(before: Product, after: Product): (string | undefined)[] {
  const out: (string | undefined)[] = [];
  if (after.variants?.length) {
    for (const v of after.variants) {
      const prev = before.variants?.find((x) => x.size === v.size);
      const was = prev ? stockOf(before, prev) : null;
      const now = stockOf(after, v);
      if (was === 0 && (now === null || now > 0)) out.push(v.size);
    }
    return out;
  }
  const was = stockOf(before);
  const now = stockOf(after);
  if ((was === 0 || before.inStock === false) && (now === null || now > 0) && after.inStock !== false) out.push(undefined);
  return out;
}
