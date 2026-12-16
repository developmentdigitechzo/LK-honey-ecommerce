import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { FileText } from "lucide-react";

// Render fresh on every request so the footer never goes stale after a deploy.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Terms & Conditions | Zuhi Hijabs",
  description:
    "Terms and conditions for shopping at Zuhi Hijabs — direct boutique orders, online prepaid payments only, shipping, and returns.",
};

export default function TermsAndConditionsPage() {
  return (
    <main className="min-h-screen flex flex-col bg-[#fdf7f9]">
      <AnnouncementBar />
      <Header />

      <section className="flex-1 py-10 sm:py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Page Header */}
          <div className="text-center mb-8 sm:mb-12">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#7b2d8e]/10 text-[#7b2d8e] text-xs font-bold uppercase tracking-widest mb-3">
              <FileText className="w-4 h-4" />
              Store Policies
            </div>
            <h1 className="text-3xl sm:text-4xl font-serif text-[#2d1238]">
              Terms &amp; <span className="italic text-[#7b2d8e]">Conditions</span>
            </h1>
            <p className="text-xs sm:text-sm text-stone-500 mt-2">
              Last updated: November 2026 &middot; Zuhi Hijabs (zuhihijabs.in)
            </p>
          </div>

          {/* Terms Content Card */}
          <div className="bg-white rounded-3xl border border-stone-200/80 shadow-2xs p-6 sm:p-10 space-y-7 text-stone-700 text-sm sm:text-[15px] leading-relaxed">
            <div>
              <h2 className="text-lg font-bold text-[#2d1238] mb-2">1. Direct Boutique — Not a Reseller</h2>
              <p>
                By accessing or placing an order on <strong>zuhihijabs.in</strong>, you agree to these Terms &amp;
                Conditions. Zuhi Hijabs operates strictly as our own direct boutique brand and is{" "}
                <strong>not</strong> a reseller or multi-vendor marketplace. All products are curated, quality-checked,
                and dispatched directly by Zuhi Hijabs.
              </p>
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#2d1238] mb-2">2. Online Prepaid Payments Only (No COD)</h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  <strong>100% Online Payment Only:</strong> We accept <strong>online / prepaid payments only</strong>{" "}
                  (UPI, Debit/Credit Cards, Netbanking, and supported Wallets via Razorpay).
                </li>
                <li>
                  <strong>No Cash on Delivery (COD):</strong> Cash on Delivery is not available on any order. Orders are
                  confirmed only after successful payment verification.
                </li>
                <li>
                  <strong>Minimum Order Value:</strong> A minimum order value of <strong>&#8377;400</strong> applies to
                  checkout.
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#2d1238] mb-2">3. Pricing &amp; Product Colours</h2>
              <p>
                All prices are listed in Indian Rupees (&#8377; / INR) and are inclusive of applicable taxes unless
                stated otherwise. We photograph our hijabs in natural lighting to show accurate shades; however, slight
                colour variations may appear depending on your phone or monitor display.
              </p>
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#2d1238] mb-2">4. Shipping &amp; Delivery</h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>Prepaid orders are packed and dispatched within 1–2 business days.</li>
                <li>Free shipping applies automatically on eligible orders (10+ hijabs or as announced on-site).</li>
                <li>
                  Please ensure your delivery address and phone number are accurate at checkout; undelivered parcels due
                  to incorrect addresses may incur re-shipping charges.
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#2d1238] mb-2">5. Cancellations, Returns &amp; Refunds</h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  <strong>Cancellations:</strong> Orders can only be cancelled before dispatch by contacting us
                  immediately.
                </li>
                <li>
                  <strong>Returns / Exchanges:</strong> Eligible within 7 days of delivery for unused, unwashed items
                  with original tags intact, or if you received a damaged/wrong item (an unboxing video is recommended
                  for faster resolution).
                </li>
                <li>
                  <strong>Refunds:</strong> Approved refunds for prepaid orders are credited back to the original online
                  payment method within 5–7 business days.
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#2d1238] mb-2">6. Contact &amp; Store Timings</h2>
              <p>
                For any order, payment, or return queries, please reach out via our{" "}
                <Link href="/contact" className="text-[#7b2d8e] font-semibold underline underline-offset-2">
                  Contact Page
                </Link>{" "}
                or WhatsApp support during store timings (<strong>11:00 AM – 10:00 PM</strong>).
              </p>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
