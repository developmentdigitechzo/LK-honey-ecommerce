import { NextRequest, NextResponse } from "next/server";
import {
  getCategoriesFromDb,
  getCategoryBySlugFromDb,
  getCategoryByIdFromDb,
  addCategoryToDb,
  updateCategoryInDb,
  deleteCategoryFromDb,
  categorySlugTaken,
} from "@/lib/categories-store";
import { requireAdmin, getVerifiedAdmin } from "@/lib/admin-guard";
import { publicCacheHeaders, PRIVATE_NO_STORE } from "@/lib/http-cache";

export const dynamic = "force-dynamic";

// GET /api/categories -> return all categories (or single by slug/id) from DB
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get("slug");
    const id = searchParams.get("id");
    const publishedOnly = searchParams.get("published") === "true";
    const isAdmin = !!(await getVerifiedAdmin(req));
    const headers = isAdmin ? PRIVATE_NO_STORE : publicCacheHeaders(req, { sMaxAge: 60, swr: 300 });

    if (slug) {
      const cat = await getCategoryBySlugFromDb(slug);
      if (!cat) {
        return NextResponse.json({ success: false, error: "Category not found" }, { status: 404 });
      }
      return NextResponse.json({ success: true, category: cat }, { headers });
    }

    if (id) {
      const cat = await getCategoryByIdFromDb(id);
      if (!cat) {
        return NextResponse.json({ success: false, error: "Category not found" }, { status: 404 });
      }
      return NextResponse.json({ success: true, category: cat }, { headers });
    }

    const categories = await getCategoriesFromDb(publishedOnly ? "published" : undefined, { fresh: isAdmin });
    return NextResponse.json({ success: true, categories }, { headers });
  } catch (error: any) {
    console.error("GET /api/categories error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// POST /api/categories -> add new category directly to DB
export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req, "catalog");
  if (denied) return denied;
  try {
    const body = await req.json();

    if (!body.name || !body.name.trim()) {
      return NextResponse.json({ success: false, error: "Category name is required" }, { status: 400 });
    }

    const newCat = await addCategoryToDb(body);
    return NextResponse.json({ success: true, category: newCat }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/categories error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// PUT /api/categories -> update category directly in DB
export async function PUT(req: NextRequest) {
  const denied = await requireAdmin(req, "catalog");
  if (denied) return denied;
  try {
    const body = await req.json();

    if (!body.id) {
      return NextResponse.json({ success: false, error: "Category ID is required" }, { status: 400 });
    }

    if (typeof body.slug === "string" && body.slug.trim() && (await categorySlugTaken(body.slug, body.id))) {
      return NextResponse.json(
        { success: false, error: `Another category already uses the URL "/category/${body.slug.trim()}". Please choose a different name.` },
        { status: 409 }
      );
    }

    const updated = await updateCategoryInDb(body.id, body);
    if (!updated) {
      return NextResponse.json({ success: false, error: "Category not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, category: updated });
  } catch (error: any) {
    console.error("PUT /api/categories error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// DELETE /api/categories?id=... -> delete category from DB
export async function DELETE(req: NextRequest) {
  const denied = await requireAdmin(req, "catalog");
  if (denied) return denied;
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "Category ID is required" }, { status: 400 });
    }

    const deleted = await deleteCategoryFromDb(id);
    if (!deleted) {
      return NextResponse.json({ success: false, error: "Category not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Category deleted successfully" });
  } catch (error: any) {
    console.error("DELETE /api/categories error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
