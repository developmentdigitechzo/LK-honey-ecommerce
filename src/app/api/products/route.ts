import { fireBackInStock } from "@/lib/automations";
import { onProductChanged } from "@/lib/engagement";
import { logAudit } from "@/lib/audit";
import { extractShadeName } from "@/lib/style-intel";
import { NextRequest, NextResponse } from "next/server";
import {
  getProductsFromDb,
  getProductByIdFromDb,
  addProductToDb,
  updateProductInDb,
  deleteProductFromDb,
} from "@/lib/products-store";
import { getAdminSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const isAdmin = !!getAdminSession(req);
    const id = searchParams.get("id");
    if (id) {
      const product = await getProductByIdFromDb(id);
      // Unpublished/draft products are only visible to the admin
      if (!product || (!isAdmin && product.status === "Unpublished")) {
        return NextResponse.json({ success: false, error: "Product not found" }, { status: 404 });
      }
      return NextResponse.json({ success: true, product });
    }

    // Visitors only ever get published products; admins can filter by any status
    const status = isAdmin ? searchParams.get("status") || undefined : "published";
    const products = await getProductsFromDb(status);
    return NextResponse.json({ success: true, products });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to fetch products" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (!body.name || !body.name.trim()) {
      return NextResponse.json(
        { success: false, error: "Product name is required" },
        { status: 400 }
      );
    }

    const effectivePrice = Number(body.price) || Number(body.variants?.[0]?.price) || 0;
    if (!effectivePrice || effectivePrice <= 0) {
      return NextResponse.json(
        { success: false, error: "Valid selling price is required" },
        { status: 400 }
      );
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

    const saved = await addProductToDb({ ...body, price: effectivePrice });
    // New design → WhatsApp alert to customers who buy/browse that fabric (2-hour delay, max one per day)
    onProductChanged(null, saved).catch(() => {});

    return NextResponse.json({ success: true, product: saved });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to save product" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();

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

    const before = await getProductByIdFromDb(body.id).catch(() => null);
    const updated = await updateProductInDb(body.id, body);
    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Product not found" },
        { status: 404 }
      );
    }
    // Back-in-stock alerts (WhatsApp & Email) for customers who registered for this shade
    const wasOut = before && (before.inStock === false || Number(before.stock ?? 1) <= 0);
    const nowIn = updated.inStock !== false && Number(updated.stock ?? 1) > 0;
    if (wasOut && nowIn) {
      const restockedShade = extractShadeName(updated.name);
      fireBackInStock(updated.id, restockedShade).catch((e) => console.error("Restock notify trigger error:", e));
    }
    // Wishlist alerts (price drop / almost sold out / back in stock) and "published" = new arrival
    onProductChanged(before, updated).catch(() => {});
    logAudit(req, "Updated product", updated.name).catch(() => {});

    return NextResponse.json({ success: true, product: updated });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to update product" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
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
    return NextResponse.json({ success: true, deleted });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to delete product" },
      { status: 500 }
    );
  }
}
