import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Reveal, Section } from "@/components/brand";
import { PageIntro, PageShell } from "@/components/common/PageShell";
import { BRAND } from "@/config/brand";
import { publishedPosts, type BlogPost } from "@/lib/site-content";
import { BlogCard } from "./BlogCard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Journal",
  description: `Recipes, honey care tips and news from ${BRAND.name}, ${BRAND.contact.city}.`,
  alternates: { canonical: "/blog" },
};

export default async function BlogIndex() {
  const posts = await publishedPosts().catch(() => [] as BlogPost[]);
  const [first, ...rest] = posts;

  return (
    <PageShell>
      <PageIntro eyebrow="The journal" title="Notes from the honey shelf" subtitle="Recipes, storage tips and news from LK Honey." />
      <Section tone="cream" space="lg" aria-label="Articles">
        {!first ? (
          <div className="flex flex-col items-center gap-4 py-10 text-center">
            <span aria-hidden="true" className="inline-flex size-14 items-center justify-center rounded-full bg-honey-tint text-honey-deep">
              <BookOpen className="size-6" />
            </span>
            <h2 className="m-0 font-serif text-2xl font-bold text-ink">First stories coming soon</h2>
            <p className="m-0 max-w-sm text-secondary">Meanwhile, explore our honey.</p>
            <Button label="Shop honey" variant="primary" href="/shop" as={Link} />
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <BlogCard post={first} featured />
            {rest.length > 0 && (
              <ul className="m-0 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((p, i) => (
                  <li key={p.id}>
                    <Reveal delay={(i % 3) * 80} className="h-full">
                      <BlogCard post={p} />
                    </Reveal>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Section>
    </PageShell>
  );
}
