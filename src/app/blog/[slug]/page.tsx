import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BreadcrumbItem, Breadcrumbs } from "@astryxdesign/core/Breadcrumbs";
import { Button } from "@astryxdesign/core/Button";
import { Section, WhatsAppButton } from "@/components/brand";
import { PageShell } from "@/components/common/PageShell";
import { ProductCard } from "@/components/shop/ProductCard";
import { BRAND } from "@/config/brand";
import { getPostBySlug, isLive, publishedPosts } from "@/lib/site-content";
import { getProductBySlugFromDb } from "@/lib/products-store";
import { contentToBlocks } from "@/lib/rich-html";
import { BlogCard, PostImage, fmtDate } from "../BlogCard";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

const site = BRAND.siteUrl.replace(/\/$/, "");
const abs = (u: string) => (/^https?:\/\//.test(u) ? u : `${site}${u.startsWith("/") ? "" : "/"}${u}`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await getPostBySlug(slug).catch(() => null);
  if (!p || !isLive(p)) return { title: "Article not found", robots: { index: false } };
  return {
    title: p.metaTitle || p.title,
    description: p.metaDescription || p.excerpt,
    alternates: { canonical: `/blog/${p.slug}` },
    openGraph: {
      title: p.metaTitle || p.title,
      description: p.metaDescription || p.excerpt,
      images: p.featureImage ? [p.featureImage] : [],
      type: "article",
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getPostBySlug(slug).catch(() => null);
  if (!post || !isLive(post)) notFound();

  const blocks = contentToBlocks(post.content);
  const products = await Promise.all(blocks.map((b) => (b.type === "product" ? getProductBySlugFromDb(b.slug).catch(() => null) : null)));
  const more = (await publishedPosts().catch(() => [])).filter((p) => p.id !== post.id).slice(0, 3);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.metaDescription || post.excerpt,
    image: post.featureImage ? [abs(post.featureImage)] : undefined,
    datePublished: post.publishAt,
    dateModified: post.updatedAt,
    author: { "@type": "Organization", name: BRAND.name },
    publisher: { "@type": "Organization", name: BRAND.name, logo: { "@type": "ImageObject", url: abs(BRAND.logo.full) } },
  };

  return (
    <PageShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <article className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 md:py-12">
        <Breadcrumbs variant="supporting">
          <BreadcrumbItem href="/">Home</BreadcrumbItem>
          <BreadcrumbItem href="/blog">Journal</BreadcrumbItem>
          <BreadcrumbItem>{post.category}</BreadcrumbItem>
        </Breadcrumbs>
        <span className="mt-6 block text-xs font-semibold uppercase tracking-widest text-honey-deep">{post.category}</span>
        <h1 className="m-0 mt-2 font-serif text-4xl font-bold leading-tight text-ink [text-wrap:balance] md:text-5xl">{post.title}</h1>
        <p className="m-0 mt-3 text-sm text-secondary">
          {fmtDate(post.publishAt, "long")} · {BRAND.name}
        </p>
        <PostImage post={post} eager className="mt-6 aspect-[16/9] rounded-page" />
        <div className="lk-prose mt-8">
          {blocks.map((b, i) =>
            b.type === "html" ? (
              <div key={i} dangerouslySetInnerHTML={{ __html: b.html }} />
            ) : products[i] ? (
              <div key={i} className="not-prose mx-auto my-8 max-w-64">
                <ProductCard product={products[i]!} />
              </div>
            ) : null,
          )}
        </div>
        <div className="mt-10 flex flex-col items-center gap-3 rounded-container border border-border bg-honey-tint p-6 text-center">
          <p className="m-0 font-serif text-xl font-bold text-ink">Questions about our honey?</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <WhatsAppButton message={`Hi ${BRAND.shortName}, I read "${post.title}" and have a question.`} />
            <Button label="Shop honey" variant="secondary" href="/shop" as={Link} />
          </div>
        </div>
      </article>
      {more.length > 0 && (
        <Section tone="white" space="md" aria-label="More articles">
          <h2 className="m-0 mb-5 font-serif text-2xl font-bold text-ink">More from the journal</h2>
          <ul className="m-0 grid list-none gap-5 p-0 sm:grid-cols-3">
            {more.map((p) => (
              <li key={p.id}>
                <BlogCard post={p} />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </PageShell>
  );
}
