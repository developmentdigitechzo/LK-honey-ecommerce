import { NextResponse } from "next/server";
import { publishedPosts } from "@/lib/site-content";

export const dynamic = "force-dynamic";

export async function GET() {
  const posts = (await publishedPosts()).map(({ content, ...p }) => p);
  return NextResponse.json({ success: true, posts });
}
