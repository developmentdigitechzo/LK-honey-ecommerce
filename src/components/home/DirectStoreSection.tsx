"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  MapPin,
  ExternalLink,
  ShieldCheck,
  Sparkles as SparkIcon,
  IndianRupee,
  Clock,
  Phone,
  Store,
  Sparkles,
} from "lucide-react";

interface DirectStoreSectionProps {
  milkImage?: string;
  mapImage?: string;
}

export const DirectStoreSection: React.FC<DirectStoreSectionProps> = ({ milkImage, mapImage }) => {
  const storeAddress = "5, Vasantham Garden, Amman Kovil Road, Kuniyamuthur, Coimbatore - 641008";
  const mapDirectionsUrl = "https://www.google.com/maps/search/?api=1&query=5+Vasantham+Garden+Amman+Kovil+Road+Kuniyamuthur+Coimbatore+641008";
  const customMap = mapImage && !mapImage.startsWith("/images/zuhi/") ? mapImage : null;
  const mapEmbed = "https://www.google.com/maps?q=Kuniyamuthur,+Coimbatore+641008&z=14&output=embed";
  const displayMilk = milkImage || "/images/zuhi/cat-modal-hijabs.svg";

  return (
    <section className="py-8 sm:py-16 bg-[#fdf7f9] relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Main Banner Card */}
        <div className="relative rounded-3xl sm:rounded-[36px] bg-gradient-to-br from-[#f8edf5] via-[#f8f4f9] to-[#efe3f2] border-2 border-[#e1cfe5] shadow-[0_12px_45px_-10px_rgba(123,45,142,0.09)] overflow-hidden p-5 sm:p-8 lg:p-10">
          
          {/* Subtle Decorative Ambient Glow & Leaves */}
          <div className="absolute -top-16 -right-16 w-64 h-64 bg-[#7b2d8e]/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center relative z-10">
            
            {/* ═════════════════════════════════════════════════════
                MAP COLUMN: Appears 3rd on mobile, 1st on desktop (left)
               ═════════════════════════════════════════════════════ */}
            <div className="order-3 lg:order-1 lg:col-span-3 xl:col-span-3 min-w-0 flex flex-col gap-3">
              <div className="bg-white rounded-2xl sm:rounded-3xl p-3.5 border border-[#efd9ea] shadow-md hover:shadow-lg transition-all duration-300">
                {/* Map Preview Graphic with Pulsing Pin (Clickable to Google Maps) */}
                <a
                  href={mapDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open Zuhi Hijabs Coimbatore boutique location in Google Maps"
                  className="relative aspect-[4/3] w-full rounded-xl sm:rounded-2xl overflow-hidden border border-stone-200/80 bg-stone-100 block group/map cursor-pointer transition-shadow hover:shadow-md"
                >
                  {customMap ? (
                    <Image src={customMap} alt="Map Location - Zuhi Hijabs Boutique" fill className="object-cover transition-transform duration-500 group-hover/map:scale-105" sizes="(max-width: 1024px) 100vw, 360px" />
                  ) : (
                    <iframe
                      title="Zuhi Hijabs boutique map"
                      src={mapEmbed}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      className="absolute inset-0 w-full h-full border-0 pointer-events-none"
                    />
                  )}

                  {/* Hover Overlay Hint */}
                  <div className="absolute inset-0 bg-black/10 opacity-0 group-hover/map:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                    <span className="bg-white/95 backdrop-blur-xs text-[#7b2d8e] text-xs font-bold px-3 py-1.5 rounded-full shadow-md flex items-center gap-1.5 border border-emerald-100">
                      <ExternalLink className="w-3.5 h-3.5" /> Open Maps
                    </span>
                  </div>

                  {/* Pulsing Location Tag */}
                  <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-xs px-2.5 py-1 rounded-full text-[11px] font-bold text-[#7b2d8e] shadow-sm flex items-center gap-1.5 border border-emerald-100">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#7b2d8e] opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-[#7b2d8e]" />
                    </span>
                    <span>Kuniyamuthur, Coimbatore</span>
                  </div>
                </a>

                {/* Visit Store Info */}
                <div className="pt-3.5 px-1.5 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#f8edf5] text-[#7b2d8e] flex items-center justify-center shrink-0 mt-0.5">
                      <MapPin className="w-4 h-4 text-[#7b2d8e]" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-serif font-bold text-sm text-[#2d1238]">
                        Visit Our Boutique
                      </h4>
                      <p className="text-xs text-stone-600 leading-relaxed mt-0.5 font-medium">
                        {storeAddress}
                      </p>
                    </div>
                  </div>

                  {/* Get Directions Button */}
                  <a
                    href={mapDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2 px-3 rounded-xl bg-white hover:bg-stone-50 border-2 border-[#7b2d8e]/30 hover:border-[#7b2d8e] text-[#7b2d8e] font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-2xs group"
                  >
                    <svg className="w-3.5 h-3.5 fill-current shrink-0" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
                      <circle cx="12" cy="9" r="2.5" fill="#FFFFFF" />
                    </svg>
                    <span>Get Directions</span>
                    <ExternalLink className="w-3 h-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </a>
                </div>
              </div>
            </div>

            {/* ═════════════════════════════════════════════════════
                CONTENT COLUMN: Appears 1st on mobile, 2nd on desktop (middle)
               ═════════════════════════════════════════════════════ */}
            <div className="order-1 lg:order-2 lg:col-span-5 xl:col-span-4 min-w-0 space-y-3.5">
              {/* Category Pill Tag */}
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#7b2d8e]/10 text-[#7b2d8e] border border-[#7b2d8e]/20 text-[11px] font-bold uppercase tracking-wider">
                <Store className="w-3.5 h-3.5 text-[#7b2d8e]" />
                <span>Try It On In Person</span>
              </div>

              {/* Main Headline */}
              <h2 className="font-serif text-2xl sm:text-3xl lg:text-[30px] font-bold text-[#2d1238] tracking-tight leading-[1.2]">
                Feel the fabric at our{" "}
                <span className="zuhi-shimmer-text italic">Coimbatore Boutique</span>
              </h2>

              {/* Tightened Short Description */}
              <p className="text-stone-600 text-xs sm:text-[13px] leading-relaxed">
                Drop by our boutique in <strong>Kuniyamuthur, Coimbatore</strong> to touch every fabric, try shades against your outfit and get
                personal styling tips from our team. Open <strong>Mon – Sat, 10 AM – 8:30 PM</strong>.
              </p>

              {/* 3 Circular Benefit Badges */}
              <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-2 pt-1">
                {/* Badge 1 */}
                <div className="flex items-center gap-1.5 min-[420px]:gap-2 bg-white/80 backdrop-blur-xs p-2 rounded-xl border border-[#efd9ea] shadow-2xs">
                  <div className="w-7 h-7 rounded-full bg-[#f8edf5] text-[#7b2d8e] flex items-center justify-center shrink-0">
                    <SparkIcon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[11px] text-[#2d1238] leading-tight">Touch &amp; Feel</p>
                    <p className="text-[9px] text-stone-500 leading-tight mt-0.5">Every fabric</p>
                  </div>
                </div>

                {/* Badge 2 */}
                <div className="flex items-center gap-1.5 min-[420px]:gap-2 bg-white/80 backdrop-blur-xs p-2 rounded-xl border border-[#efd9ea] shadow-2xs">
                  <div className="w-7 h-7 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[11px] text-[#2d1238] leading-tight">Style Help</p>
                    <p className="text-[9px] text-stone-500 leading-tight mt-0.5">Personal advice</p>
                  </div>
                </div>

                {/* Badge 3 */}
                <div className="flex items-center gap-1.5 min-[420px]:gap-2 bg-white/80 backdrop-blur-xs p-2 rounded-xl border border-[#efd9ea] shadow-2xs">
                  <div className="w-7 h-7 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                    <IndianRupee className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[11px] text-[#2d1238] leading-tight">Store Offers</p>
                    <p className="text-[9px] text-stone-500 leading-tight mt-0.5">In-store deals</p>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-2.5 sm:gap-3 pt-1">
                <a
                  href={mapDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-6 py-3 min-h-[44px] rounded-full bg-[#7b2d8e] hover:bg-[#5e2170] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all duration-200"
                >
                  <MapPin className="w-4 h-4" />
                  <span>Get Directions</span>
                </a>

                <Link
                  href="/contact"
                  className="px-4 py-3 min-h-[44px] rounded-full bg-white hover:bg-stone-50 border border-stone-200 text-stone-700 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-2xs transition-colors"
                >
                  <Phone className="w-3.5 h-3.5 text-[#7b2d8e]" />
                  <span>Call the Boutique</span>
                </Link>
              </div>
            </div>

            {/* ═════════════════════════════════════════════════════
                IMAGE COLUMN: Appears 2nd on mobile, 3rd on desktop (right)
               ═════════════════════════════════════════════════════ */}
            <div className="order-2 lg:order-3 lg:col-span-4 xl:col-span-5 min-w-0 flex justify-center lg:justify-end relative">
              <div className="relative w-full max-w-[320px] sm:max-w-[380px] lg:max-w-[420px] xl:max-w-[460px] aspect-[4/3] flex items-center justify-center my-2 sm:my-0">
                {/* Decorative Ambient Radial Glow */}
                <div className="absolute inset-1 rounded-full bg-white/70 border border-dashed border-[#d7bfdd]" />
                
                {/* Boutique visual */}
                <div className="relative w-full h-full flex items-center justify-center p-2">
                  <Image
                    src={displayMilk}
                    alt="Premium hijabs at the Zuhi Hijabs boutique"
                    fill
                    priority
                    className="object-contain drop-shadow-[0_14px_28px_rgba(123,45,142,0.16)] hover:scale-105 transition-transform duration-300"
                    sizes="(max-width: 1024px) 100vw, 460px"
                  />
                </div>

                {/* Floating Highlight Badges with Smooth Floating & Live Fresh Animation */}
                <div className="absolute -top-2 -right-1 sm:-top-3 sm:right-0 bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-full shadow-[0_6px_20px_-4px_rgba(123,45,142,0.22)] border border-[#7b2d8e]/25 flex items-center gap-2 text-[11px] sm:text-xs font-bold text-[#7b2d8e] animate-float hover:scale-105 transition-all duration-300 select-none z-20 cursor-default">
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#7b2d8e] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#7b2d8e]" />
                  </span>
                  <span className="text-sm inline-block animate-bounce [animation-duration:2.6s]">🧕</span>
                  <span className="tracking-wide">New Arrivals</span>
                </div>

                <div className="absolute -bottom-2 -left-1 sm:-bottom-3 sm:left-0 bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-full shadow-[0_6px_20px_-4px_rgba(217,119,6,0.22)] border border-amber-300/70 flex items-center gap-2 text-[11px] sm:text-xs font-bold text-amber-900 animate-float [animation-delay:1.8s] hover:scale-105 transition-all duration-300 select-none z-20 cursor-default">
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-500 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
                  </span>
                  <span className="text-sm inline-block animate-bounce [animation-duration:2.8s] [animation-delay:1.2s]">🎁</span>
                  <span className="tracking-wide">Gift Wrapping</span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </section>
  );
};
