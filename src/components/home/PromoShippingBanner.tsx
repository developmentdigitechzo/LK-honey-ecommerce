import React from "react";
import Link from "next/link";
import { Sparkles, Truck, ArrowRight } from "lucide-react";

interface PromoShippingBannerProps {
  text: string;
  endDate?: string;
}

function formatShortDate(dateStr?: string): string {
  if (!dateStr) return "";
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function PromoShippingBanner({ text, endDate }: PromoShippingBannerProps) {
  const formattedEnd = formatShortDate(endDate);

  return (
    <div className="bg-gradient-to-r from-[#4b185a] via-[#7b2d8e] to-[#5e2170] text-white border-y border-white/15 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 text-center">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold tracking-wide">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-300/20 text-amber-200 shrink-0">
            <Truck className="w-3.5 h-3.5" />
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0 hidden sm:inline" />
            <span>{text}</span>
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {formattedEnd && (
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/15 text-amber-200 border border-white/20">
              Valid till {formattedEnd}
            </span>
          )}
          <Link
            href="/shop"
            className="inline-flex items-center gap-1 text-xs font-bold bg-white text-[#5e2170] hover:bg-amber-100 px-3 py-1 rounded-full transition-colors shadow-2xs"
          >
            <span>Shop Now</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
