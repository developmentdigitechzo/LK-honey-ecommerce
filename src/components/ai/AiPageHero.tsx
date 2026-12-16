import React from "react";
import Link from "next/link";
import { ChevronRight, Sparkles } from "lucide-react";

/** Plain page title in the same style as Wishlist / Account pages (breadcrumb + serif title). */
export const AiPageHero: React.FC<{ crumb: string; title: string; sub: string }> = ({ crumb, title, sub }) => (
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
    <div className="flex items-center gap-2 text-xs text-stone-500">
      <Link href="/" className="hover:text-[#7b2d8e] transition-colors">Home</Link>
      <ChevronRight className="w-3.5 h-3.5" />
      <span className="text-[#7b2d8e] font-semibold">{crumb}</span>
    </div>
    <div className="pt-4 pb-4 border-b border-stone-200">
      <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#2d1238] flex items-center gap-2">
        {title} <Sparkles className="w-5 h-5 text-[#b1276f]" aria-hidden="true" />
      </h1>
      <p className="text-xs sm:text-sm text-stone-500 mt-1">{sub}</p>
    </div>
  </div>
);
