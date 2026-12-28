import Link from "next/link";
import type { BlogPost } from "@/lib/site-content";

export const fmtDate = (d?: string, month: "short" | "long" = "short") =>
  d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month, year: "numeric" }) : "";

/** Feature image. Posts without one show nothing rather than a placeholder. */
export function PostImage({ post, eager = false, className = "" }: { post: BlogPost; eager?: boolean; className?: string }) {
  if (!post.featureImage) return null;
  return (
    <span className={`relative block overflow-hidden rounded-container bg-muted ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={post.featureImage} alt="" loading={eager ? "eager" : "lazy"} className="absolute inset-0 h-full w-full object-cover" />
    </span>
  );
}

export function BlogCard({ post, eager = false, as: Title = "h2" }: { post: BlogPost; eager?: boolean; as?: "h2" | "h3" }) {
  return (
    <Link href={`/blog/${post.slug}`} className="press flex h-full flex-col gap-3 border-t border-border pt-4 no-underline">
      <PostImage post={post} eager={eager} className="aspect-[16/10]" />
      <Title className="lk-display-4 m-0 text-ink">{post.title}</Title>
      {post.excerpt && <span className="line-clamp-3 text-base text-secondary">{post.excerpt}</span>}
      <span className="mt-auto text-sm text-secondary">
        {post.category}, {fmtDate(post.publishAt)}
      </span>
    </Link>
  );
}
