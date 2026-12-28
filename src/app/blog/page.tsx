import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Button } from "@astryxdesign/core/Button";
import { Skeleton } from "@/components/brand";
import { PAGE_X, PageIntro, PageShell } from "@/components/common/PageShell";
import { BRAND } from "@/config/brand";
import { publishedPosts, type BlogPost } from "@/lib/site-content";
import { BlogCard } from "./BlogCard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Journal",
  description: `Recipes, honey care tips and news from ${BRAND.name}, ${BRAND.contact.city}.`,
  alternates: { canonical: "/blog" },
};

async function Posts() {
  const posts = await publishedPosts().catch(() => [] as BlogPost[]);
  if (!posts.length)
    return (
      <div className="flex flex-col items-start gap-4 border-t border-border pt-6">
        <h2 className="lk-display-4 m-0 text-ink">First stories coming soon</h2>
        <p className="m-0 text-secondary">Meanwhile, explore our honey.</p>
        <Button label="Shop honey" variant="honey" size="lg" className="min-h-12" href="/shop" as={Link} />
      </div>
    );
  return (
    <ul className="m-0 grid list-none gap-8 p-0 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((p, i) => (
        <li key={p.id}>
          <BlogCard post={p} eager={i === 0} />
        </li>
      ))}
    </ul>
  );
}

export default function BlogIndex() {
  return (
    <PageShell>
      <PageIntro title="Journal" subtitle="Recipes, storage tips and news from LK Honey." />
      <div className={`${PAGE_X} pb-16`}>
        <Suspense
          fallback={
            <div aria-busy aria-label="Loading articles" className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} height={220} index={i} />
              ))}
            </div>
          }
        >
          <Posts />
        </Suspense>
      </div>
    </PageShell>
  );
}
