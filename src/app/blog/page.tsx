import React from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { publishedPosts } from "@/lib/site-content";
import { getSiteImagesFromDb } from "@/lib/site-images-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Hijab Style Journal – Styling Guides, Fabric Care & Eid Edits",
  description: "Styling guides, fabric and care tips and festive edits from Zuhi Hijabs, Coimbatore.",
  alternates: { canonical: "https://zuhihijabs.in/blog" },
};

const fmt = (d?: string) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

export default async function BlogIndex() {
  const [posts, siteImages] = await Promise.all([
    publishedPosts(),
    getSiteImagesFromDb().catch(() => ({} as Record<string, string>)),
  ]);
  const [first, ...rest] = posts;
  const blogBanner = siteImages?.blog_banner || "/images/banners/banner_blog.png";
  return (
    <main className="min-h-screen flex flex-col bg-[#fffafc]">
      <Header />
      
      {/* Blog Hero Banner — Static Single Banner */}
      <section className="relative w-full overflow-hidden bg-[#faf4f8] border-b border-[#efd9ea]">
        <div className="relative w-full min-h-[280px] sm:min-h-[340px] lg:h-[380px] flex items-center justify-center text-center">
          <Image
            src={blogBanner}
            alt="The Zuhi Style Journal"
            fill
            priority
            className="object-cover object-top"
            sizes="100vw"
          />
          {/* Subtle soft gradient overlay */}
          <div className="absolute inset-0 bg-[#fff8fa]/35 backdrop-blur-[0.5px] pointer-events-none" />

          {/* Centered Content */}
          <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 text-center">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/85 backdrop-blur-md border border-[#efd9ea] text-[#7b2d8e] text-xs font-bold uppercase tracking-[0.2em] shadow-xs mb-3">
              The Zuhi Journal
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-[#2d1238] tracking-tight drop-shadow-xs">
              Style Notes for the Modest Queen
            </h1>
            <p className="text-xs sm:text-sm md:text-base text-[#5b4560] mt-2.5 max-w-xl mx-auto font-medium leading-relaxed drop-shadow-2xs">
              Fabric care routines, effortless draping tutorials, festive edits and styling inspirations.
            </p>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 sm:py-14 flex-1">
        {!first ? (
          <div className="text-center py-16">
            <p className="font-serif text-2xl text-[#2d1238]">New stories are on the way 🌸</p>
            <Link href="/shop" className="inline-flex mt-5 px-6 py-3 rounded-full bg-[#663a8b] text-white font-semibold">Shop the collection</Link>
          </div>
        ) : (
          <>
            <Link href={`/blog/${first.slug}`} className="group grid md:grid-cols-2 gap-6 md:gap-10 items-center bg-white rounded-3xl border-2 border-[#efd9ea] hover:border-[#7b2d8e] p-4 sm:p-6 transition-all hover:shadow-[0_16px_32px_rgba(123,45,142,0.14)]">
              <div className="zuhi-sheen relative aspect-[16/10] rounded-2xl overflow-hidden bg-[#fbeef5]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={first.featureImage} alt={first.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-[#b1276f]">{first.category}</span>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#2d1238] mt-2 leading-tight">{first.title}</h2>
                <p className="text-sm text-[#5b4560] mt-3 leading-relaxed">{first.excerpt}</p>
                <p className="text-xs text-stone-500 mt-4">{fmt(first.publishAt)}</p>
              </div>
            </Link>
            {rest.length > 0 && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-8">
                {rest.map((p) => (
                  <Link key={p.id} href={`/blog/${p.slug}`} className="group bg-white rounded-3xl border-2 border-[#efd9ea] hover:border-[#7b2d8e] overflow-hidden transition-all hover:-translate-y-1 hover:shadow-[0_16px_32px_rgba(123,45,142,0.14)]">
                    <div className="zuhi-sheen aspect-[16/10] bg-[#fbeef5] overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.featureImage} alt={p.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                    </div>
                    <div className="p-5">
                      <span className="text-[11px] font-bold uppercase tracking-widest text-[#b1276f]">{p.category}</span>
                      <h3 className="font-serif text-lg font-bold text-[#2d1238] mt-1.5 leading-snug">{p.title}</h3>
                      <p className="text-sm text-[#5b4560] mt-2 line-clamp-3">{p.excerpt}</p>
                      <p className="text-xs text-stone-500 mt-3">{fmt(p.publishAt)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
      </section>
      <Footer />
    </main>
  );
}
