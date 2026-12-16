import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { AnnouncementBar } from "@/components/home/AnnouncementBar";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { ShieldCheck } from "lucide-react";

// Render fresh on every request so the footer never goes stale after a deploy.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Privacy Policy | Zuhi Hijabs",
  description:
    "How Zuhi Hijabs collects, uses, and protects your personal information when you shop our curated hijab boutique.",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen flex flex-col bg-[#fdf7f9]">
      <AnnouncementBar />
      <Header />

      <section className="flex-1 py-10 sm:py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Page Header */}
          <div className="text-center mb-8 sm:mb-12">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#7b2d8e]/10 text-[#7b2d8e] text-xs font-bold uppercase tracking-widest mb-3">
              <ShieldCheck className="w-4 h-4" />
              Your Privacy Matters
            </div>
            <h1 className="text-3xl sm:text-4xl font-serif text-[#2d1238]">
              Privacy <span className="italic text-[#7b2d8e]">Policy</span>
            </h1>
            <p className="text-xs sm:text-sm text-stone-500 mt-2">
              Last updated: November 2026 &middot; Zuhi Hijabs (zuhihijabs.in)
            </p>
          </div>

          {/* Policy Content Card */}
          <div className="bg-white rounded-3xl border border-stone-200/80 shadow-2xs p-6 sm:p-10 space-y-7 text-stone-700 text-sm sm:text-[15px] leading-relaxed">
            <div>
              <h2 className="text-lg font-bold text-[#2d1238] mb-2">1. Who We Are</h2>
              <p>
                Zuhi Hijabs (<strong>zuhihijabs.in</strong>) is an independent, direct-to-customer hijab and modest
                accessories boutique. We sell our own curated collections directly to customers — we are{" "}
                <strong>not</strong> a third-party marketplace or reseller platform. This Privacy Policy explains how we
                handle your information when you browse or place an order with us.
              </p>
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#2d1238] mb-2">2. Information We Collect</h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  <strong>Contact &amp; Delivery Details:</strong> Name, phone number, email address, and shipping
                  address provided during checkout or account sign-in.
                </li>
                <li>
                  <strong>Order &amp; Payment Information:</strong> Items ordered, order value, and payment transaction
                  references. All orders are <strong>online prepaid payments only</strong> (processed securely via
                  Razorpay — UPI, Cards, Netbanking, Wallets). We do <strong>not</strong> store your card numbers, CVV,
                  or UPI PIN on our servers.
                </li>
                <li>
                  <strong>Customer Support &amp; Notifications:</strong> Messages sent via our contact form, WhatsApp
                  support, or restock/order-update alerts.
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#2d1238] mb-2">3. How We Use Your Information</h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>To verify, pack, ship, and deliver your prepaid orders accurately.</li>
                <li>To send order confirmations, dispatch tracking, and customer support responses via Email or WhatsApp.</li>
                <li>To manage your wishlist, Zuhi Petals loyalty rewards, and saved delivery addresses.</li>
                <li>To prevent fraud, duplicate charges, and unauthorized access.</li>
              </ul>
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#2d1238] mb-2">4. Data Sharing &amp; Security</h2>
              <p>
                We <strong>never sell or rent</strong> your personal data to third parties or marketers. Your details are
                shared only with essential service partners required to fulfil your order — specifically our payment
                gateway (Razorpay) and courier/delivery partners. All traffic on <strong>zuhihijabs.in</strong> is
                encrypted via HTTPS.
              </p>
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#2d1238] mb-2">5. Cookies &amp; Sessions</h2>
              <p>
                We use essential cookies and local browser storage to keep your shopping bag, wishlist, and signed-in
                session active across pages. You can clear cookies anytime in your browser settings.
              </p>
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#2d1238] mb-2">6. Your Rights &amp; Contact Us</h2>
              <p>
                You may request to view, update, or delete your account details by reaching out to us through our{" "}
                <Link href="/contact" className="text-[#7b2d8e] font-semibold underline underline-offset-2">
                  Contact Page
                </Link>{" "}
                during store hours (11:00 AM – 10:00 PM).
              </p>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
