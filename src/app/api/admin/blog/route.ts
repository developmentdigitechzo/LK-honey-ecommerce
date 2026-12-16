import { NextRequest, NextResponse } from "next/server";
import { BLOG_CATEGORIES, deletePost, listPosts, savePost } from "@/lib/site-content";
import { actorFrom, logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req, "blog");
  if (denied) return denied;
  return NextResponse.json({ success: true, posts: await listPosts(), categories: BLOG_CATEGORIES });
}
export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req, "blog");
  if (denied) return denied;
  try {
    const p = await savePost(await req.json(), actorFrom(req).actor);
    await logAudit(req, p.status === "draft" ? "Saved blog draft" : `Blog post ${p.status}`, p.title);
    return NextResponse.json({ success: true, post: p });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message }, { status: 400 });
  }
}
export async function DELETE(req: NextRequest) {
  const denied = await requireAdmin(req, "blog");
  if (denied) return denied;
  const id = req.nextUrl.searchParams.get("id") || "";
  const done = await deletePost(id);
  if (done) await logAudit(req, "Deleted blog post", id);
  return NextResponse.json({ success: done });
}
