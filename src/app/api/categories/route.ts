import { NextRequest, NextResponse } from "next/server";
import {
  getCategoriesFromDb,
  getCategoryBySlugFromDb,
  getCategoryByIdFromDb,
  addCategoryToDb,
  updateCategoryInDb,
  deleteCategoryFromDb,
  categorySlugTaken,
  CategoryInputError,
} from "@/lib/categories-store";
import { requireAdmin, getVerifiedAdmin } from "@/lib/admin-guard";
import { readJsonObject } from "@/lib/http";
import { logAudit } from "@/lib/audit";
import { publicCacheHeaders, PRIVATE_NO_STORE } from "@/lib/http-cache";

export const dynamic = "force-dynamic";

/** Our own validation messages go to the admin; anything else is a server fault and stays generic. */
function failure(where: string, error: unknown) {
  if (error instanceof CategoryInputError) return NextResponse.json({ success: false, error: error.message }, { status: error.status });
  console.error(`${where} error:`, error);
  return NextResponse.json({ success: false, error: "Something went wrong. Please try again." }, { status: 500 });
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);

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
    return failure("GET /api/categories", error);
  }
}

// POST /api/categories -> add new category directly to DB
export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req, "catalog");
  if (denied) return denied;
  try {
    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const raw = parsed.body;
    const name = text(raw.name, 120);
    if (!name) return NextResponse.json({ success: false, error: "Category name is required" }, { status: 400 });
    if (raw.status !== undefined && !["Published", "Draft", "Unpublished"].includes(raw.status)) {
      return NextResponse.json({ success: false, error: "Status must be Published, Draft or Unpublished." }, { status: 400 });
    }
    // whitelist: the id is always generated here, never taken from the request
    const body = { name, slug: text(raw.slug, 100), image: text(raw.image, 500), description: text(raw.description, 1000), status: raw.status };

    const newCat = await addCategoryToDb(body);
    await logAudit(req, "Created category", newCat.name);
    return NextResponse.json({ success: true, category: newCat }, { status: 201 });
  } catch (error: any) {
    return failure("POST /api/categories", error);
  }
}

// PUT /api/categories -> update category directly in DB
export async function PUT(req: NextRequest) {
  const denied = await requireAdmin(req, "catalog");
  if (denied) return denied;
  try {
    const parsed = await readJsonObject(req);
    if (!parsed.ok) return parsed.res;
    const body = parsed.body;

    if (!body.id || typeof body.id !== "string") {
      return NextResponse.json({ success: false, error: "Category ID is required" }, { status: 400 });
    }

    if (typeof body.slug === "string" && body.slug.trim() && (await categorySlugTaken(body.slug, body.id))) {
      return NextResponse.json(
        { success: false, error: `Another category already uses the URL "/category/${body.slug.trim()}". Please choose a different name.` },
        { status: 409 }
      );
    }

    if (body.name !== undefined && !text(body.name, 120)) {
      return NextResponse.json({ success: false, error: "Category name cannot be empty." }, { status: 400 });
    }
    if (body.status !== undefined && !["Published", "Draft", "Unpublished"].includes(body.status)) {
      return NextResponse.json({ success: false, error: "Status must be Published, Draft or Unpublished." }, { status: 400 });
    }
    const updated = await updateCategoryInDb(body.id, {
      name: text(body.name, 120),
      slug: text(body.slug, 100),
      image: text(body.image, 500),
      description: text(body.description, 1000),
      status: body.status,
    });
    if (!updated) {
      return NextResponse.json({ success: false, error: "Category not found" }, { status: 404 });
    }

    await logAudit(req, "Updated category", updated.name);
    return NextResponse.json({ success: true, category: updated });
  } catch (error: any) {
    return failure("PUT /api/categories", error);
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

    const before = await getCategoryByIdFromDb(id);
    const deleted = await deleteCategoryFromDb(id);
    if (!deleted) {
      return NextResponse.json({ success: false, error: "Category not found" }, { status: 404 });
    }
    await logAudit(req, "Deleted category", before?.name || id);

    return NextResponse.json({ success: true, message: "Category deleted successfully" });
  } catch (error: any) {
    return failure("DELETE /api/categories", error);
  }
}
