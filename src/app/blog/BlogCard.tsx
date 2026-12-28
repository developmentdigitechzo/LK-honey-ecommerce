import Link from "next/link";
import type { BlogPost } from "@/lib/site-content";
import { HoneycombPattern } from "@/components/home/HoneycombPattern";

export const fmtDate = (d?: string, month: "short" | "long" = "short") =>
  d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month, year: "numeric" }) : "";

/** Feature image, or a honeycomb placeholder when the post has none. */
export function PostImage({ post, eager = false, className = "" }: { post: BlogPost; eager?: boolean; className?: string }) {
  return (
    <span className={`relative block overflow-hidden bg-honey-tint ${className}`}>
      {post.featureImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={post.featureImage}
          alt=""
          loading={eager ? "eager" : "lazy"}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-slow ease-standard group-hover:scale-105"
        />
      ) : (
        <>
          <HoneycombPattern className="text-champagne/50" />
          <span className="absolute inset-0 flex items-center justify-center font-serif text-2xl font-bold text-honey-deep">{post.category}</span>
        </>
      )}
    </span>
  );
}

export function BlogCard({ post, featured = false }: { post: BlogPost; featured?: boolean }) {
  return (
    <Link
      href={`/blog/${post.slug}`}
      className={`group flex h-full flex-col overflow-hidden rounded-container border border-border bg-surface shadow-low transition-[box-shadow,transform] duration-medium ease-standard hover:-translate-y-1 hover:shadow-med ${
        featured ? "md:grid md:grid-cols-2" : ""
      }`}
    >
      <PostImage post={post} eager={featured} className={featured ? "aspect-[16/10] md:aspect-auto md:min-h-72" : "aspect-[16/10]"} />
      <span className={`flex flex-1 flex-col gap-2 ${featured ? "p-6 md:p-10" : "p-5"}`}>
        <span className="text-xs font-semibold uppercase tracking-widest text-honey-deep">{post.category}</span>
        <span className={`font-serif font-bold leading-tight text-ink ${featured ? "text-3xl" : "text-xl"}`}>{post.title}</span>
        {post.excerpt && <span className="line-clamp-3 text-sm leading-relaxed text-secondary">{post.excerpt}</span>}
        <span className="mt-auto pt-2 text-xs text-secondary">{fmtDate(post.publishAt)}</span>
      </span>
    </Link>
  );
}
