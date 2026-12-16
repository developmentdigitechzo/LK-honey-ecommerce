"use client";

import React, { useState, useEffect } from "react";
import { fetchPublicSettings } from "@/lib/public-settings";
import Link from "next/link";
import {
  Facebook,
  Instagram,
  Youtube,
  Twitter,
  CheckCircle2,
  MapPin,
  Phone,
  Clock,
  Mail,
  ExternalLink,
} from "lucide-react";
import { Logo } from "@/components/common/Logo";

const QUICK_LINKS = [
  { name: "Home", href: "/" },
  { name: "Our Story", href: "/about" },
  { name: "Shop", href: "/shop" },
  { name: "Categories", href: "/category" },
  { name: "Contact", href: "/contact" },
];

export const Footer: React.FC = () => {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const [storeSettings, setStoreSettings] = useState({
    storeName: "Zuhi Hijabs",
    storeEmail: "zuhihijabsofficial@gmail.com",
    storePhone: "+91 70106 81385",
    storeAddress: "5, Vasantham Garden, Amman Kovil Road, Kuniyamuthur, Coimbatore - 641008",
    shopTimings: "11:00 AM – 10:00 PM",
  });

  useEffect(() => {
    fetchPublicSettings().then((settings) => {
      if (settings) setStoreSettings((prev) => ({ ...prev, ...settings }));
    });
  }, []);

  const [successMessage, setSuccessMessage] = useState("Thank you! You are subscribed to updates.");

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setStatus("error");
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    setStatus("loading");
    try {
      const res = await fetch("/api/subscribers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), source: "footer" }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setStatus("success");
        setSuccessMessage(
          data.isDuplicate
            ? "You are already subscribed to updates!"
            : "Thank you! You are now subscribed to updates."
        );
        setEmail("");
        setTimeout(() => setStatus("idle"), 5000);
      } else {
        setStatus("error");
        setErrorMessage(data.error || "Subscription failed. Please try again.");
      }
    } catch (err) {
      console.error("Footer subscribe error:", err);
      setStatus("error");
      setErrorMessage("Failed to subscribe. Please try again.");
    }
  };

  const renderAddress = (addr: string) => {
    if (addr.includes("\n")) {
      return <span className="whitespace-pre-line leading-relaxed">{addr}</span>;
    }
    const parts = addr.split(/,\s*/);
    if (parts.length >= 3) {
      const line1 = parts.slice(0, 2).join(", ");
      const line2 = parts.slice(2).join(", ");
      return (
        <span className="leading-relaxed">
          {line1},<br />
          {line2}
        </span>
      );
    }
    return <span className="leading-relaxed">{addr}</span>;
  };

  return (
    <footer className="bg-[#220a2b] text-[#f0e7f2] pt-14 pb-8 relative overflow-hidden border-t border-[#330e3d]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-6 pb-12 border-b border-[#40124c]">
          {/* Brand Info & Socials */}
          <div className="lg:col-span-3 space-y-4">
            <Logo variant="light" size="lg" />
            <p className="text-xs sm:text-sm text-[#e8cbe0] leading-relaxed max-w-sm mt-3">
              Unique Collections. Premium Quality. Timeless Elegance. <br />
              A dedicated space exclusively for hijabs – Coimbatore, since 2022.
            </p>

            {/* Social Icons */}
            <div className="flex items-center gap-3 pt-3">
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-[#340e3e] hover:bg-[#8a3a9e] text-white flex items-center justify-center transition-colors duration-200"
                aria-label="Facebook"
              >
                <Facebook className="w-4 h-4" />
              </a>
              <a
                href="https://www.instagram.com/zuhi_hijabs/"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-[#340e3e] hover:bg-[#8a3a9e] text-white flex items-center justify-center transition-colors duration-200"
                aria-label="Instagram"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href="https://youtube.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-[#340e3e] hover:bg-[#8a3a9e] text-white flex items-center justify-center transition-colors duration-200"
                aria-label="YouTube"
              >
                <Youtube className="w-4 h-4" />
              </a>
              <a
                href="https://x.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-[#340e3e] hover:bg-[#8a3a9e] text-white flex items-center justify-center transition-colors duration-200"
                aria-label="X (Twitter)"
              >
                <Twitter className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Column 1: Quick Links (Navbar Links) */}
          <div className="lg:col-span-2">
            <h4 className="text-sm font-semibold tracking-wider text-white uppercase mb-4">
              Quick Links
            </h4>
            <ul className="space-y-2.5 text-xs sm:text-sm text-[#e8cbe0]">
              {QUICK_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="hover:text-[#c2287a] transition-colors inline-block"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 2: Store Information (Dynamic from Admin Settings) */}
          <div className="lg:col-span-3">
            <h4 className="text-sm font-semibold tracking-wider text-white uppercase mb-4">
              Store Information
            </h4>
            <ul className="space-y-3 text-xs sm:text-sm text-[#e8cbe0]">
              {storeSettings.storeAddress && (
                <li className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#c2287a] shrink-0 mt-0.5" />
                  {renderAddress(storeSettings.storeAddress)}
                </li>
              )}
              {storeSettings.storePhone && (
                <li className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#c2287a] shrink-0" />
                  <a
                    href={`tel:${storeSettings.storePhone.replace(/\s+/g, "")}`}
                    className="hover:text-[#c2287a] transition-colors"
                  >
                    {storeSettings.storePhone}
                  </a>
                </li>
              )}
              {storeSettings.shopTimings && (
                <li className="flex items-start gap-2.5 leading-relaxed">
                  <Clock className="w-4 h-4 text-[#c2287a] shrink-0 mt-0.5" />
                  <span>{storeSettings.shopTimings}</span>
                </li>
              )}
              {storeSettings.storeEmail && (
                <li className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-[#c2287a] shrink-0" />
                  <a
                    href={`mailto:${storeSettings.storeEmail}`}
                    className="hover:text-[#c2287a] transition-colors"
                  >
                    {storeSettings.storeEmail}
                  </a>
                </li>
              )}
            </ul>
          </div>

          {/* Column 3: Get Updates */}
          <div className="lg:col-span-4">
            <h4 className="text-sm font-semibold tracking-wider text-white uppercase mb-3">
              Get Updates
            </h4>
            <p className="text-xs text-[#e8cbe0] mb-3.5 leading-relaxed max-w-sm">
              Subscribe to our newsletter for exclusive offers, new drops and styling tips.
            </p>

            {status === "success" ? (
              <div className="p-3 bg-[#340e3e] border border-[#8a3a9e] rounded-xl flex items-center gap-2 text-[#e363a7] text-xs max-w-sm">
                <CheckCircle2 className="w-4 h-4 text-[#c2287a] shrink-0" />
                <span>{successMessage}</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="space-y-2 max-w-sm">
                <div className="flex items-center rounded-full bg-white p-1 min-h-[44px] shadow-inner focus-within:ring-2 focus-within:ring-[#c2287a] transition-all">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (status === "error") setStatus("idle");
                    }}
                    placeholder="Enter your email"
                    className="flex-1 min-w-0 px-3.5 py-2 text-xs text-stone-900 bg-transparent placeholder-stone-400 focus:outline-none"
                    aria-label="Email address for newsletter"
                  />
                  <button
                    type="submit"
                    disabled={status === "loading"}
                    className="px-4 py-2 min-h-[38px] rounded-full bg-[#7b2d8e] hover:bg-[#8a3a9e] active:bg-[#7b2d8e] text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer disabled:opacity-60 flex items-center justify-center"
                  >
                    {status === "loading" ? "Subscribing..." : "Subscribe"}
                  </button>
                </div>
                {status === "error" && (
                  <p className="text-[11px] text-red-300 pl-3">{errorMessage}</p>
                )}
              </form>
            )}
          </div>
        </div>

        {/* Payment & Trust Badges Strip (Matching Reference Image) */}
        <div className="py-6 md:pr-24 border-b border-[#40124c] flex flex-col md:flex-row items-center justify-between gap-5 sm:gap-6 text-xs text-[#e8cbe0]">
          {/* Trust Guarantees (Left side) */}
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-3 xs:gap-x-4 sm:gap-x-6 gap-y-2 text-[11px] sm:text-xs">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full border border-[#c2287a]/50 flex items-center justify-center text-[10px] sm:text-xs shrink-0">
                ✨
              </span>
              <span className="font-medium text-stone-100 whitespace-nowrap">Premium Fabrics</span>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full border border-[#c2287a]/50 flex items-center justify-center text-[10px] sm:text-xs shrink-0">
                🔒
              </span>
              <span className="font-medium text-stone-100 whitespace-nowrap">Secure Payments</span>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full border border-[#c2287a]/50 flex items-center justify-center text-[10px] sm:text-xs shrink-0">
                🧕
              </span>
              <span className="font-medium text-stone-100 whitespace-nowrap">Coimbatore Boutique</span>
            </div>
          </div>

          {/* We Accept Payment Badges (Right side) */}
          <div className="flex flex-col sm:flex-row items-center md:justify-end gap-1.5 sm:gap-3 text-center">
            <span className="text-[10px] sm:text-[11px] uppercase tracking-wider text-stone-300 font-semibold">
              We Accept:
            </span>
            <div className="flex items-center gap-1.5 sm:gap-2 justify-center flex-wrap">
              <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md bg-white text-[#2d1238] font-bold text-[10px] sm:text-[11px] shadow-2xs whitespace-nowrap">
                UPI
              </span>
              <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md bg-white text-[#1a1f71] font-black text-[10px] sm:text-[11px] italic tracking-tight shadow-2xs whitespace-nowrap">
                VISA
              </span>
              <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md bg-white text-[#eb001b] font-bold text-[10px] sm:text-[11px] shadow-2xs whitespace-nowrap">
                Mastercard
              </span>
              <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md bg-white text-[#8a3a9e] font-semibold text-[10px] sm:text-[11px] shadow-2xs whitespace-nowrap">
                Net Banking
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 pb-16 md:pb-0 md:pr-24 flex flex-col md:flex-row items-center justify-between text-[11px] sm:text-xs text-[#c3a0cc] gap-3 sm:gap-4 text-center md:text-left">
          <p>© {new Date().getFullYear()} Zuhi Hijabs. All rights reserved.</p>

          <p className="flex items-center justify-center gap-1.5 text-stone-300">
            <span>Developed by</span>
            <a
              href="https://www.digitechzo.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-white hover:text-[#c2287a] transition-colors underline-offset-4 hover:underline inline-flex items-center gap-1"
            >
              <span>Digitechzo</span>
              <ExternalLink className="w-3 h-3 text-[#c2287a]" />
            </a>
          </p>

          <div className="flex items-center gap-4 sm:gap-6">
            <Link href="/privacy-policy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <span>|</span>
            <Link href="/terms-and-conditions" className="hover:text-white transition-colors">
              Terms &amp; Conditions
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
