import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { ProductCard } from "@/components/shop/ProductCard";
import { getPostBySlug, isLive, publishedPosts } from "@/lib/site-content";
import { getProductBySlugFromDb } from "@/lib/products-store";
import { contentToBlocks } from "@/lib/rich-html";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await getPostBySlug(slug);
  if (!p || !isLive(p)) return { title: "Post not found" };
  return {
    title: p.metaTitle || p.title,
    description: p.metaDescription || p.excerpt,
    alternates: { canonical: `https://zuhihijabs.in/blog/${p.slug}` },
    openGraph: { title: p.metaTitle || p.title, description: p.metaDescription || p.excerpt, images: p.featureImage ? [p.featureImage] : [], type: "article" },
  };
}

export default async function BlogPost({ params }: Props) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post || !isLive(post)) notFound();

  const blocks = contentToBlocks(post.content);
  const products = await Promise.all(blocks.map((b) => (b.type === "product" ? getProductBySlugFromDb(b.slug).catch(() => null) : null)));
  const more = (await publishedPosts()).filter((p) => p.id !== post.id).slice(0, 3);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.metaDescription || post.excerpt,
    image: post.featureImage ? [`https://zuhihijabs.in${post.featureImage}`] : undefined,
    datePublished: post.publishAt,
    dateModified: post.updatedAt,
    author: { "@type": "Organization", name: "Zuhi Hijabs" },
    publisher: { "@type": "Organization", name: "Zuhi Hijabs", logo: { "@type": "ImageObject", url: "https://zuhihijabs.in/images/logo.png" } },
  };

  return (
    <main className="min-h-screen flex flex-col bg-[#fffafc]">
      <Header />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-12 flex-1">
        <nav className="text-xs text-stone-500 mb-5" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-[#7b2d8e]">Home</Link> / <Link href="/blog" className="hover:text-[#7b2d8e]">Journal</Link> / <span className="text-[#7b2d8e]">{post.category}</span>
        </nav>
        <span className="text-xs font-bold uppercase tracking-widest text-[#b1276f]">{post.category}</span>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-[#2d1238] tracking-tight leading-[1.1] mt-2">{post.title}</h1>
        <p className="text-sm text-stone-500 mt-3">
          {post.publishAt && new Date(post.publishAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })} · Zuhi Hijabs
        </p>
        <div className="mt-6 rounded-3xl overflow-hidden bg-[#fbeef5] aspect-[16/9]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={post.featureImage} alt={post.title} className="w-full h-full object-cover" />
        </div>
        <div className="zuhi-prose mt-8">
          {blocks.map((b, i) =>
            b.type === "html" ? (
              <div key={i} dangerouslySetInnerHTML={{ __html: b.html }} />
            ) : products[i] ? (
              <div key={i} className="my-8 max-w-[260px] mx-auto not-prose">
                <ProductCard product={products[i]!} />
              </div>
            ) : null
          )}
        </div>
        <div className="mt-10 rounded-3xl bg-gradient-to-br from-[#fbeef5] to-[#efe0f6] border border-[#f0dcea] p-6 text-center">
          <p className="font-serif text-xl font-bold text-[#2d1238]">Need help choosing your shade?</p>
          <p className="text-sm text-[#5b4560] mt-1">Our team replies on WhatsApp – or browse the full collection.</p>
          <div className="mt-4 flex flex-col sm:flex-row gap-3 justify-center">
            <a href="https://wa.me/917010681385" target="_blank" rel="noopener noreferrer" className="inline-flex justify-center items-center min-h-[44px] px-6 rounded-full bg-[#25D366] text-white font-semibold">Chat on WhatsApp</a>
            <Link href="/shop" className="inline-flex justify-center items-center min-h-[44px] px-6 rounded-full bg-[#663a8b] text-white font-semibold">Shop hijabs</Link>
          </div>
        </div>
      </article>
      {more.length > 0 && (
        <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pb-14">
          <h2 className="font-serif text-2xl font-bold text-[#2d1238] mb-5">More from the journal</h2>
          <div className="grid sm:grid-cols-3 gap-5">
            {more.map((p) => (
              <Link key={p.id} href={`/blog/${p.slug}`} className="group bg-white rounded-3xl border-2 border-[#efd9ea] hover:border-[#7b2d8e] overflow-hidden transition-all hover:-translate-y-1">
                <div className="aspect-[16/10] bg-[#fbeef5] overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.featureImage} alt={p.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                </div>
                <p className="p-4 font-serif font-bold text-[#2d1238] leading-snug">{p.title}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
      <Footer />
    </main>
  );
}
