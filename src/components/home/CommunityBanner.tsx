"use client";

import React, { useState } from "react";
import Image from "next/image";
import { CheckCircle, Send } from "lucide-react";

interface CommunityBannerProps {
  bgImage?: string;
}

export const CommunityBanner: React.FC<CommunityBannerProps> = ({ bgImage }) => {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success">("idle");
  const [feedbackMsg, setFeedbackMsg] = useState("Thank you for joining our community!");
  const displayBg = bgImage || "/images/zuhi/banner-slide-1.svg";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setStatus("loading");
    try {
      const res = await fetch("/api/subscribers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), source: "community_banner" }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setStatus("success");
        setFeedbackMsg(
          data.isDuplicate
            ? "You are already subscribed to updates!"
            : "Thank you for joining our community!"
        );
        setEmail("");
        setTimeout(() => setStatus("idle"), 5000);
      } else {
        setStatus("idle");
      }
    } catch (err) {
      console.error("Subscription error:", err);
      setStatus("idle");
    }
  };

  return (
    <section className="relative w-full overflow-hidden border-t border-[#e2d2e6] py-4 sm:py-5.5 bg-[#ede4ef]">
      {/* Background art */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <Image
          src={displayBg}
          alt="Zuhi Hijabs community"
          fill
          sizes="100vw"
          className="object-cover object-right-top"
          priority
        />
      </div>

      {/* Content Container */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 md:px-12 lg:px-16">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 md:gap-8">
          
          {/* Left Text Block - Positioned on left, completely clear of leaves */}
          <div className="text-center md:text-left shrink-0 pl-0 sm:pl-14 md:pl-20 lg:pl-24 xl:pl-28">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#7b2d8e] mb-0.5">
              STAY UPDATED
            </p>
            <h2 className="font-serif text-lg sm:text-xl lg:text-[22px] font-bold text-[#201423] tracking-tight leading-snug">
              Join the Zuhi Modest Queens Circle 💜
            </h2>
            <p className="text-stone-600 text-[11px] sm:text-xs mt-0.5 font-normal">
              Be first to see new drops, styling tips and members-only offers.
            </p>
          </div>

          {/* Right Subscribe Form (Matching User Reference Image) */}
          <div className="w-full md:w-auto shrink-0 max-w-xs sm:max-w-sm pr-0 sm:pr-4 md:pr-6 lg:pr-8">
            <form onSubmit={handleSubmit} className="relative">
              <div className="flex items-center bg-white rounded-full p-1 shadow-[0_2px_12px_rgba(0,0,0,0.06)] border border-stone-200/80 focus-within:border-[#7b2d8e] focus-within:ring-2 focus-within:ring-[#7b2d8e]/20 transition-all">
                <input
                  type="email"
                  required
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-w-0 pl-3 sm:pl-3.5 pr-2 py-1 text-xs text-stone-800 placeholder-stone-400 bg-transparent focus:outline-none rounded-full"
                />
                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="shrink-0 bg-[#7b2d8e] hover:bg-[#64237a] active:scale-95 text-white px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shadow-xs cursor-pointer disabled:opacity-70 whitespace-nowrap"
                >
                  {status === "loading"
                    ? "Subscribing..."
                    : status === "success"
                    ? "Subscribed!"
                    : "Subscribe"}
                </button>
              </div>

              {/* Feedback Message */}
              {status === "success" && (
                <div className="absolute -bottom-5 left-2 right-2 text-center md:text-left text-[11px] font-semibold text-[#7b2d8e] flex items-center justify-center md:justify-start gap-1 animate-fadeIn">
                  <CheckCircle className="w-3 h-3" />
                  <span>{feedbackMsg}</span>
                </div>
              )}
            </form>
          </div>

        </div>
      </div>
    </section>
  );
};
