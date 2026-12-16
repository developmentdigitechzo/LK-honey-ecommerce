"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useScrollScene } from "@/components/zuhi/useScrollScene";
import Link from "next/link";
import { ArrowRight, Feather, Gem, HeartHandshake, Sparkles, MapPin, Palette, ChevronLeft, ChevronRight, Clock, Phone, Instagram, ExternalLink } from "lucide-react";
import { HijabFigure, Flower } from "@/components/zuhi/HijabFigure";
import { Reveal } from "@/components/zuhi/Motion";

/**
 * Our Story — Zuhi Hijabs.
 * Content from the client (Nov 2026): founded 2022, founder H. Hazirabegam, 10,000+ Hijabis served,
 * vision and promise. Add a founder photo here when the client shares one.
 */
interface OurStoryClientProps {
  siteImages?: Record<string, string>;
}

const CHAPTERS = [
  {
    mark: "2022 · The beginning",
    image: "/images/story-chapter-1-v2.jpg",
    title: "A dedicated space exclusively for hijabs",
    text: "Zuhi Hijabs was founded in 2022 with one vision: a dedicated space only for hijabs, bringing together quality, uniqueness and elegance under one roof in Coimbatore.",
  },
  {
    mark: "Our craft",
    image: "/images/story-chapter-2.jpg",
    title: "Handpicked, premium fabrics",
    text: "Every piece is carefully handpicked: Premium Malaysian Chiffon, Turkish Cotton, Jersey, Satin, Organza, Stonework hijabs and many more exclusive varieties – from everyday essentials to luxurious occasion wear.",
  },
  {
    mark: "Today · 10,000+ Hijabis",
    image: "/images/story-chapter-3.jpg",
    title: "Loved by 10,000+ Hijabis",
    text: "With the love and trust of our customers, we have served 10,000+ Hijabis through our online and offline boutique, reaching customers across India.",
  },
];

const PROMISE = [
  { icon: Sparkles, title: "Exclusive & unique", text: "Exclusive and unique collections you won't find everywhere." },
  { icon: Gem, title: "Premium-quality fabrics", text: "Rich colours, neat finishing and drapes that hold their shape." },
  { icon: Palette, title: "Carefully handpicked", text: "Every design is chosen by hand, never at random." },
  { icon: Feather, title: "Comfort & quality", text: "A selection focused on all-day comfort and lasting quality." },
  { icon: HeartHandshake, title: "Online & offline", text: "A dedicated shopping experience online and at our Coimbatore boutique." },
];

/** Beautiful blooming boutique floral marker on the timeline. */
const FlowerMark = () => (
  <div className="st-flower-inner relative w-8 h-8 flex items-center justify-center select-none group/flower">
    {/* Animated outer ring that blooms around the flower when reached on scroll */}
    <span aria-hidden className="st-flower-ring absolute -inset-2 rounded-full border-2 border-[#c2287a]/65 pointer-events-none" />
    {/* Soft glowing ambient circle behind the blossom */}
    <div className="absolute inset-0 rounded-full bg-white shadow-[0_3px_12px_rgba(177,39,111,0.25)] border-2 border-[#b1276f]/50 group-hover/flower:border-[#b1276f] group-hover/flower:scale-110 transition-all duration-300" />
    {/* 8-Petal Luxury Blooming Blossom SVG */}
    <svg viewBox="0 0 32 32" className="w-6 h-6 relative z-10 transition-transform duration-700 group-hover/flower:rotate-45" fill="none">
      {/* 8 Blooming Petals */}
      <circle cx="16" cy="7.5" r="3.6" fill="#fce4f0" stroke="#b1276f" strokeWidth="1.2" />
      <circle cx="22" cy="10" r="3.6" fill="#fce4f0" stroke="#b1276f" strokeWidth="1.2" />
      <circle cx="24.5" cy="16" r="3.6" fill="#fce4f0" stroke="#b1276f" strokeWidth="1.2" />
      <circle cx="22" cy="22" r="3.6" fill="#fce4f0" stroke="#b1276f" strokeWidth="1.2" />
      <circle cx="16" cy="24.5" r="3.6" fill="#fce4f0" stroke="#b1276f" strokeWidth="1.2" />
      <circle cx="10" cy="22" r="3.6" fill="#fce4f0" stroke="#b1276f" strokeWidth="1.2" />
      <circle cx="7.5" cy="16" r="3.6" fill="#fce4f0" stroke="#b1276f" strokeWidth="1.2" />
      <circle cx="10" cy="10" r="3.6" fill="#fce4f0" stroke="#b1276f" strokeWidth="1.2" />
      {/* Center Golden Core */}
      <circle cx="16" cy="16" r="4.2" fill="#fff" stroke="#b1276f" strokeWidth="1.4" />
      <circle cx="16" cy="16" r="2.2" fill="#e8a838" />
    </svg>
  </div>
);

export const OurStoryClient: React.FC<OurStoryClientProps> = ({ siteImages }) => {
  // 3 Timeline Chapters
  const chapters = [
    {
      mark: "2022 · The beginning",
      image: siteImages?.story_chapter_1 || "/images/story-chapter-1-v2.jpg",
      title: "A dedicated space exclusively for hijabs",
      text: "Zuhi Hijabs was founded in 2022 with one vision: a dedicated space only for hijabs, bringing together quality, uniqueness and elegance under one roof in Coimbatore.",
    },
    {
      mark: "Our craft",
      image: siteImages?.story_chapter_2 || "/images/story-chapter-2.jpg",
      title: "Handpicked, premium fabrics",
      text: "Every piece is carefully handpicked: Premium Malaysian Chiffon, Turkish Cotton, Jersey, Satin, Organza, Stonework hijabs and many more exclusive varieties – from everyday essentials to luxurious occasion wear.",
    },
    {
      mark: "Today · 10,000+ Hijabis",
      image: siteImages?.story_chapter_3 || "/images/story-chapter-3.jpg",
      title: "Loved by 10,000+ Hijabis",
      text: "With the love and trust of our customers, we have served 10,000+ Hijabis through our online and offline boutique, reaching customers across India.",
    },
  ];

  // Carousel index for "Our Promise"
  const [promiseIndex, setPromiseIndex] = useState(0);

  const prevPromise = () => {
    setPromiseIndex((prev) => (prev === 0 ? PROMISE.length - 1 : prev - 1));
  };

  const nextPromise = () => {
    setPromiseIndex((prev) => (prev + 1) % PROMISE.length);
  };

  // 3 visible cards on desktop (cycling smoothly)
  const visibleCardsDesktop = [
    PROMISE[promiseIndex],
    PROMISE[(promiseIndex + 1) % PROMISE.length],
    PROMISE[(promiseIndex + 2) % PROMISE.length],
  ];

  // Timeline: gold line grows with scroll; each chapter's star lights up when the line reaches it
  const timelineRef = useRef<HTMLElement>(null);
  useScrollScene(timelineRef, { anchor: 0.6, threshold: 0 });
  useEffect(() => {
    const root = timelineRef.current;
    if (!root || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && (e.target as HTMLElement).setAttribute("data-lit", "1")),
      { rootMargin: "0px 0px -40% 0px" }
    );
    root.querySelectorAll("[data-chapter]").forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, []);

  return (
    <div className="overflow-hidden">
      {/* ── Hero Banner: Full-bleed Image Background with Text Overlay (Bright & Vibrant) ── */}
      <section className="relative w-full min-h-[500px] sm:min-h-[560px] lg:min-h-[620px] flex items-center justify-center overflow-hidden">
        {/* Background Banner Image (Bright & Clearly Visible) */}
        <div className="absolute inset-0 z-0">
          <Image
            src={siteImages?.story_banner || "/images/about-banner.jpg"}
            alt="Zuhi Hijabs Boutique"
            fill
            priority
            className="object-cover object-top brightness-100 contrast-105"
            sizes="100vw"
          />
          {/* Black shadow overlay so overlaid text stays crisp and easy to read */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/50 to-black/65" />
        </div>

        {/* Content Overlaid Directly on Background */}
        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 text-center text-white">
          <Reveal>
            <p className="font-handwriting text-3xl sm:text-4xl text-[#fde4f2] drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
              Our Story
            </p>
            <h1 className="font-serif text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.1] mt-2 text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)]">
              The future of <span className="italic text-[#fae19a]">modest queen</span>
            </h1>
            <p className="mt-5 sm:mt-6 text-white max-w-2xl mx-auto text-sm sm:text-base lg:text-lg leading-relaxed font-sans drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] font-medium">
              A dedicated space exclusively for hijabs. Since 2022, Zuhi Hijabs has brought carefully handpicked, premium-quality
              hijabs to women who appreciate comfort, elegance and distinctive designs.
            </p>
            <div className="mt-7 sm:mt-9 flex flex-wrap items-center justify-center gap-2.5 sm:gap-4 text-xs sm:text-sm font-semibold text-white">
              <span className="px-4 py-1.5 rounded-full bg-black/40 backdrop-blur-md border border-white/40 shadow-lg">
                ✨ Since 2022
              </span>
              <span className="px-4 py-1.5 rounded-full bg-black/40 backdrop-blur-md border border-white/40 shadow-lg">
                ✨ 10,000+ Hijabis served
              </span>
              <span className="px-4 py-1.5 rounded-full bg-black/40 backdrop-blur-md border border-white/40 shadow-lg">
                ✨ Online &amp; offline boutique
              </span>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Chapters */}
      <section ref={timelineRef} className="story-timeline relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-16 sm:space-y-24">
        {/* gold timeline rail: left on phones, centre on tablets/desktop */}
        <div aria-hidden className="st-rail absolute top-16 sm:top-24 bottom-16 sm:bottom-24 left-5 md:left-1/2 w-px md:-translate-x-1/2 bg-[#e9d6c0]">
          <div className="st-fill absolute inset-0 origin-top bg-gradient-to-b from-[#c9a46a] via-[#d4b06a] to-[#b1276f]" />
        </div>
        {chapters.map((c, i) => {
          // 2nd chapter (i === 1): image right side, content left side
          const isReversed = i === 1;

          return (
            <div
              key={c.title}
              data-chapter
              className="st-chapter relative pl-9 md:pl-0 grid md:grid-cols-2 gap-8 md:gap-14 items-center"
            >
              {/* Botanical Flower Marker (Replaces the star/diamond) */}
              <span className="st-flower absolute left-5 md:left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 hidden md:block">
                <FlowerMark />
              </span>
              <span className="st-flower absolute left-5 top-4 -translate-x-1/2 z-10 md:hidden">
                <FlowerMark />
              </span>

              {/* Image Column: md:order-2 for 2nd chapter (right side), md:order-1 for 1st & 3rd (left side) */}
              <Reveal
                variant={isReversed ? "right" : "left"}
                className={`w-full ${isReversed ? "md:order-2" : "md:order-1"}`}
              >
                <div className="relative mx-auto w-full max-w-[440px] aspect-[16/11] rounded-[28px] sm:rounded-[34px] overflow-hidden shadow-[0_16px_40px_rgba(45,18,56,0.12)] border-4 border-white bg-white group">
                  <Image
                    src={c.image}
                    alt={c.title}
                    fill
                    className="object-cover object-center group-hover:scale-105 transition-transform duration-700 ease-out"
                    sizes="(max-width: 768px) 100vw, 440px"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent pointer-events-none" />
                </div>
              </Reveal>

              {/* Content Column: md:order-1 for 2nd chapter (left side), md:order-2 for 1st & 3rd (right side) */}
              <Reveal
                variant={isReversed ? "left" : "right"}
                delay={120}
                className={`w-full ${isReversed ? "md:order-1" : "md:order-2"}`}
              >
                <span className="inline-block text-xs font-bold uppercase tracking-[0.2em] text-[#b1276f] bg-[#fbf0f6] px-3.5 py-1 rounded-full border border-[#f1d5e6]">
                  {c.mark}
                </span>
                <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-[#2d1238] mt-3 leading-snug">
                  {c.title}
                </h2>
                <p className="mt-4 text-[#5b4560] leading-relaxed text-sm sm:text-base font-sans">
                  {c.text}
                </p>
              </Reveal>
            </div>
          );
        })}
      </section>

      {/* Vision + Founder */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-24 grid md:grid-cols-2 gap-5">
        <Reveal variant="left">
          <div className="h-full rounded-[28px] bg-gradient-to-br from-[#fbeef5] to-[#efe0f6] border border-[#f0dcea] p-7 sm:p-9">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#b1276f]">Our Vision</span>
            <p className="font-serif text-xl sm:text-2xl text-[#2d1238] mt-3 leading-snug">
              To become a leading destination for exclusive premium hijab collections, making unique and quality-assured hijabs
              accessible across India and beyond.
            </p>
          </div>
        </Reveal>
        <Reveal variant="right" delay={120}>
          <div className="h-full rounded-[28px] bg-white border border-[#f0dcea] p-7 sm:p-9 flex flex-col justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#b1276f]">Founder</span>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#2d1238] mt-2">H. Hazirabegam</h2>
              <p className="text-sm text-[#5b4560] mt-1">Founder &amp; Creative Director, Zuhi Hijabs</p>
            </div>
            <p className="font-handwriting text-2xl sm:text-3xl text-[#b1276f] mt-6 leading-snug">
              Unique Collections. Premium Quality. Timeless Elegance.
            </p>
          </div>
        </Reveal>
      </section>

      {/* ── Values: "Our Promise" Section (Redesigned Seamless Wave & Centered 3-Card Carousel) ── */}
      <section className="relative w-full overflow-hidden select-none">
        {/* Top Organic Wave Transition (Seamless connection with dark section below) */}
        <div className="w-full overflow-hidden leading-none -mb-1 select-none pointer-events-none">
          <svg
            viewBox="0 0 1440 90"
            preserveAspectRatio="none"
            className="w-full h-12 sm:h-20 lg:h-24 block text-[#200828]"
            fill="currentColor"
          >
            <path d="M0,35 C320,85 540,5 720,40 C900,75 1160,10 1440,35 L1440,90 L0,90 Z" />
          </svg>
        </div>

        {/* Main Section Background */}
        <div className="relative bg-[#200828] text-white py-6 sm:py-10 px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="relative z-10 max-w-4xl mx-auto text-center mb-8 sm:mb-12">
            <Reveal>
              {/* Eyebrow Outline Pill (Matching Reference) */}
              <div className="inline-block border border-[#f0e86c]/70 bg-[#f0e86c]/10 px-4 py-1 rounded-sm text-[11px] font-bold uppercase tracking-[0.22em] text-[#f0e86c] shadow-xs mb-3">
                What We Stand For
              </div>

              {/* Main Heading */}
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white mt-1">
                Our Promise
              </h2>

              {/* Subtitle */}
              <p className="mt-2 text-xs sm:text-sm text-stone-300 max-w-md mx-auto leading-relaxed">
                Dedicated exclusively to modest fashion, authentic fabrics, and timeless elegance.
              </p>

              {/* Center Decorative Botanical Flourish (Matching Reference) */}
              <div className="flex items-center justify-center gap-3 my-5 text-[#f0e86c]/70 select-none" aria-hidden="true">
                <span className="w-10 sm:w-16 h-px bg-gradient-to-r from-transparent to-[#f0e86c]/70" />
                <svg width="44" height="12" viewBox="0 0 44 12" fill="currentColor">
                  <path d="M22 6C18 6 14 1 8 1C4 1 1 4 0 6C1 8 4 11 8 11C14 11 18 6 22 6Z" opacity="0.6" />
                  <path d="M22 6C26 6 30 1 36 1C40 1 43 4 44 6C43 8 40 11 36 11C30 11 26 6 22 6Z" opacity="0.6" />
                  <circle cx="22" cy="6" r="2.2" fill="#f0e86c" />
                </svg>
                <span className="w-10 sm:w-16 h-px bg-gradient-to-l from-transparent to-[#f0e86c]/70" />
              </div>
            </Reveal>
          </div>

          {/* ── 3-Card Centered View with Side Navigation (Matching Reference Image Exactly) ── */}
          <div className="relative z-10 max-w-6xl mx-auto px-2 sm:px-6">
            <div className="relative flex items-center justify-center">
              {/* Left Arrow Button */}
              <button
                onClick={prevPromise}
                className="absolute -left-3 sm:-left-6 lg:-left-8 z-30 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/10 hover:bg-[#f0e86c] text-white hover:text-[#200828] border border-white/20 hover:border-[#f0e86c] flex items-center justify-center transition-all duration-300 shadow-xl cursor-pointer active:scale-95"
                aria-label="Previous promise"
              >
                <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>

              {/* Desktop 3-Card Grid (Always 3 complete, centered cards - never cut off) */}
              <div className="hidden md:grid md:grid-cols-3 gap-6 w-full max-w-5xl py-2">
                {visibleCardsDesktop.map((v, idx) => {
                  const Icon = v.icon;
                  return (
                    <div
                      key={`${v.title}-${idx}`}
                      className="rounded-[30px] bg-[#17051d]/90 hover:bg-[#17051d] border border-[#f0e86c]/30 hover:border-[#f0e86c]/70 p-7 sm:p-8 text-center transition-all duration-300 hover:-translate-y-2 shadow-[0_12px_32px_rgba(0,0,0,0.4)] flex flex-col justify-between group"
                    >
                      <div>
                        {/* Top Circular Emblem with Double Gold Ring Frame */}
                        <div className="w-24 h-24 sm:w-28 sm:h-28 mx-auto rounded-full p-1.5 border-2 border-[#f0e86c]/50 bg-[#2d0c38] shadow-[0_8px_20px_rgba(0,0,0,0.35)] flex items-center justify-center group-hover:scale-105 group-hover:border-[#f0e86c] transition-all duration-300">
                          <div className="w-full h-full rounded-full bg-gradient-to-tr from-[#663a8b] via-[#8d2560] to-[#b1276f] border border-white/20 flex items-center justify-center shadow-inner relative overflow-hidden">
                            <Icon className="w-9 h-9 sm:w-10 sm:h-10 text-[#f0e86c] drop-shadow-sm group-hover:rotate-6 transition-transform duration-300" />
                          </div>
                        </div>

                        {/* Card Title */}
                        <h3 className="font-serif font-bold text-lg sm:text-xl text-white mt-5 group-hover:text-[#f0e86c] transition-colors leading-snug">
                          {v.title}
                        </h3>

                        {/* Horizontal Gold Accent Divider */}
                        <div className="w-10 h-0.5 bg-[#f0e86c] mx-auto my-3.5 rounded-full group-hover:w-16 transition-all duration-300" />

                        {/* Content Description (100% Unchanged) */}
                        <p className="text-xs sm:text-sm text-stone-300 leading-relaxed font-sans min-h-[44px]">
                          {v.text}
                        </p>
                      </div>

                      {/* Bottom Action Link ("Learn More" matching reference) */}
                      <div className="mt-6 pt-4 border-t border-white/10">
                        <Link
                          href="/shop"
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#f0e86c] hover:text-white uppercase tracking-wider underline underline-offset-4 transition-colors"
                        >
                          <span>Learn More</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Mobile Single Card View */}
              <div className="md:hidden w-full max-w-sm py-2 px-1">
                {(() => {
                  const v = PROMISE[promiseIndex];
                  const Icon = v.icon;
                  return (
                    <div className="rounded-[28px] bg-[#17051d]/90 border border-[#f0e86c]/30 p-7 text-center shadow-xl flex flex-col justify-between">
                      <div>
                        <div className="w-24 h-24 mx-auto rounded-full p-1.5 border-2 border-[#f0e86c]/50 bg-[#2d0c38] flex items-center justify-center">
                          <div className="w-full h-full rounded-full bg-gradient-to-tr from-[#663a8b] via-[#8d2560] to-[#b1276f] border border-white/20 flex items-center justify-center shadow-inner">
                            <Icon className="w-9 h-9 text-[#f0e86c]" />
                          </div>
                        </div>
                        <h3 className="font-serif font-bold text-lg text-white mt-4">{v.title}</h3>
                        <div className="w-10 h-0.5 bg-[#f0e86c] mx-auto my-3 rounded-full" />
                        <p className="text-xs text-stone-300 leading-relaxed font-sans">{v.text}</p>
                      </div>
                      <div className="mt-5 pt-3 border-t border-white/10">
                        <Link
                          href="/shop"
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#f0e86c] uppercase tracking-wider underline underline-offset-4"
                        >
                          <span>Learn More</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Right Arrow Button */}
              <button
                onClick={nextPromise}
                className="absolute -right-3 sm:-right-6 lg:-right-8 z-30 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/10 hover:bg-[#f0e86c] text-white hover:text-[#200828] border border-white/20 hover:border-[#f0e86c] flex items-center justify-center transition-all duration-300 shadow-xl cursor-pointer active:scale-95"
                aria-label="Next promise"
              >
                <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
            </div>

            {/* Pagination Dots (5 items) */}
            <div className="flex items-center justify-center gap-2 mt-6">
              {PROMISE.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setPromiseIndex(idx)}
                  className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                    promiseIndex === idx ? "w-8 bg-[#f0e86c]" : "w-2 bg-white/30 hover:bg-white/60"
                  }`}
                  aria-label={`Go to slide ${idx + 1}`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Organic Wave Transition (Seamless connection with light section below) */}
        <div className="w-full overflow-hidden leading-none -mt-1 select-none pointer-events-none">
          <svg
            viewBox="0 0 1440 90"
            preserveAspectRatio="none"
            className="w-full h-12 sm:h-20 lg:h-24 block text-[#200828]"
            fill="currentColor"
          >
            <path d="M0,0 L1440,0 L1440,55 C1160,80 900,15 720,50 C540,85 320,5 0,55 Z" />
          </svg>
        </div>
      </section>

      {/* Visit + CTA */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <Reveal variant="zoom">
          <div className="relative rounded-[36px] overflow-hidden bg-gradient-to-br from-[#270d32] via-[#3d164b] to-[#631f6c] text-white shadow-2xl border border-[#8e4da3]/30 p-7 sm:p-12 lg:p-14">
            {/* Ambient decorative glow + subtle corner blossom */}
            <div aria-hidden className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#b1276f]/30 blur-3xl" />
            <div aria-hidden className="pointer-events-none absolute -bottom-24 -right-24 w-80 h-80 rounded-full bg-[#f3c677]/15 blur-3xl" />
            <svg aria-hidden viewBox="0 0 100 100" className="pointer-events-none absolute -top-6 -right-6 w-36 h-36 opacity-20">
              <Flower x={50} y={50} s={2.4} petal="#f8bbd0" center="#f6e07c" className="zuhi-bloom" />
            </svg>

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Left: Editorial Headline + CTAs */}
              <div className="lg:col-span-7 text-center lg:text-left">
                <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 text-[11px] font-semibold tracking-[0.18em] uppercase text-[#f8d794]">
                  <Sparkles className="w-3.5 h-3.5" /> Coimbatore Flagship Boutique
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-white mt-4 leading-tight">
                  Visit our boutique
                </h2>
                <p className="text-[#e8d9ee] mt-3 text-sm sm:text-base max-w-xl mx-auto lg:mx-0 leading-relaxed">
                  Experience our handpicked Malaysian chiffon, Turkish cotton, satin and stonework hijabs in person — feel every drape and find your signature shade.
                </p>

                <div className="mt-7 flex flex-wrap gap-3 justify-center lg:justify-start">
                  <Link
                    href="/shop"
                    className="zuhi-sheen inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-gradient-to-r from-[#d8478f] via-[#b1276f] to-[#7b2d8e] text-white font-semibold shadow-lg shadow-[#b1276f]/30 hover:-translate-y-0.5 transition-transform"
                  >
                    Shop the Collection <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href="/contact"
                    className="inline-flex items-center justify-center px-6 py-3.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/25 text-white font-semibold backdrop-blur-sm transition-colors"
                  >
                    Contact Us
                  </Link>
                  <a
                    href="https://www.instagram.com/zuhi_hijabs/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#fdf6f9] hover:bg-white text-[#7b2d8e] font-semibold shadow-sm transition-colors"
                  >
                    <Instagram className="w-4 h-4 text-[#b1276f]" /> @zuhi_hijabs
                  </a>
                </div>
              </div>

              {/* Right: Glassmorphic Boutique Info Card */}
              <div className="lg:col-span-5">
                <div className="rounded-3xl bg-white/95 text-[#2d1238] p-6 sm:p-7 shadow-xl border border-white/60 space-y-5">
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-2xl bg-[#f8edf5] text-[#b1276f] flex items-center justify-center shrink-0">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#7b2d8e]">Boutique Address</p>
                      <p className="text-sm font-medium text-[#2d1238] mt-1 leading-relaxed">
                        5, Vasantham Garden, Amman Kovil Road, Kuniyamuthur, Coimbatore - 641008
                      </p>
                    </div>
                  </div>

                  <div className="h-px bg-[#efe3f2]" />

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-2xl bg-[#f8edf5] text-[#663a8b] flex items-center justify-center shrink-0">
                        <Clock className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#7b2d8e]">Store Timings</p>
                        <p className="text-sm font-semibold text-[#2d1238] mt-0.5">11:00 AM – 10:00 PM</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-2xl bg-[#f8edf5] text-[#663a8b] flex items-center justify-center shrink-0">
                        <Phone className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#7b2d8e]">Call / WhatsApp</p>
                        <a href="tel:+917010681385" className="text-sm font-semibold text-[#2d1238] hover:text-[#b1276f] mt-0.5 inline-block">
                          +91 70106 81385
                        </a>
                      </div>
                    </div>
                  </div>

                  <div className="pt-1 flex gap-2.5">
                    <a
                      href="https://maps.google.com/?q=5+Vasantham+Garden+Amman+Kovil+Road+Kuniyamuthur+Coimbatore+641008"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2d1238] hover:bg-[#461c57] text-white text-xs font-semibold transition-colors"
                    >
                      Get Directions <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <a
                      href="https://wa.me/917010681385"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#f8edf5] hover:bg-[#f0dcec] text-[#7b2d8e] text-xs font-semibold border border-[#7b2d8e]/20 transition-colors"
                    >
                      WhatsApp Us
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
};
