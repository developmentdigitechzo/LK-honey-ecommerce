"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { fetchPublicSettings } from "@/lib/public-settings";
import {
  Mail,
  Phone,
  Clock,
  User,
  MessageSquare,
  ChevronDown,
  ArrowRight,
  CheckCircle2,
  Truck,
  Sparkles as Leaf,
  CreditCard,
  AlertCircle,
} from "lucide-react";

interface ContactClientProps {
  siteImages?: Record<string, string>;
}

export const ContactClient: React.FC<ContactClientProps> = ({ siteImages }) => {
  const productsCardImg = siteImages?.contact_products_card || "/images/banners/banner_contact.png";
  // Same source as the footer: admin store settings, with the same defaults
  const [storeSettings, setStoreSettings] = useState({
    storeEmail: "zuhihijabsofficial@gmail.com",
    storePhone: "+91 70106 81385",
    shopTimings: "11:00 AM – 10:00 PM",
  });

  useEffect(() => {
    fetchPublicSettings().then((settings) => {
      if (settings) setStoreSettings((prev) => ({ ...prev, ...settings }));
    });
  }, []);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    topic: "",
    message: "",
  });

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      setError("Please fill in all required fields.");
      return;
    }

    if (formData.phone && formData.phone.replace(/\D/g, "").length !== 10) {
      setError("Phone number must be exactly 10 digits.");
      return;
    }

    setLoading(true);
    try {
      const topicLabels: Record<string, string> = {
        general: "General Inquiry",
        order: "Order Status & Delivery",
        product: "Product Quality & Fabric",
        wholesale: "Bulk & Wholesale Purchases",
        feedback: "Feedback & Suggestions",
      };
      const resolvedTopic = topicLabels[formData.topic] || formData.topic || "General Inquiry";

      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name.trim(),
          email: formData.email.trim(),
          phone: formData.phone.trim(),
          topic: resolvedTopic,
          message: formData.message.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Failed to send your message. Please try again.");
        return;
      }

      setSubmitted(true);
      setFormData({
        name: "",
        email: "",
        phone: "",
        topic: "",
        message: "",
      });
    } catch (err: any) {
      console.error("Contact form submission error:", err);
      setError("An unexpected error occurred. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full bg-[#fdf8fa]">
      {/* ========================================================
          1. HERO BANNER — Single Static Banner
         ======================================================== */}
      <section className="relative overflow-hidden border-b border-[#ece7dc] py-10 sm:py-14 lg:py-16 min-h-[280px] sm:min-h-[340px] lg:h-[400px] flex items-center bg-[#2d1238]">
        {/* Static Single Banner Image */}
        <div className="absolute inset-0 z-0">
          <Image
            src={siteImages?.contact_banner || "/images/banners/banner_contact.png"}
            alt="Zuhi Hijabs - Contact Us"
            fill
            priority
            className="object-cover object-center"
            sizes="100vw"
          />
        </div>

        {/* Left-focused gradient overlay for crystal-clear readability */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#2d1238]/90 via-[#2d1238]/50 to-transparent z-[5] pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#2d1238]/70 via-transparent to-transparent z-[5] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
          <div className="max-w-xl lg:max-w-2xl space-y-2.5 sm:space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[#f7b8d8] text-[10px] sm:text-[11px] uppercase tracking-[0.2em] font-bold shadow-sm">
              <Leaf className="w-3 h-3 text-[#f7b8d8]" />
              Get in Touch
            </span>

            <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold text-white tracking-tight leading-[1.12] drop-shadow-xl">
              <span>We&apos;re Here </span>
              <span className="text-[#fcd34d] drop-shadow-[0_2px_12px_rgba(252,211,77,0.35)]">to Help</span>
            </h1>

            <p className="text-xs sm:text-sm md:text-base text-stone-200 leading-relaxed drop-shadow-sm max-w-lg font-normal">
              A little care goes a long way. Questions about fabrics, sizes, orders or styling? Send us a message or reach out directly.
            </p>
          </div>
        </div>
      </section>

      {/* ========================================================
          2. MAIN 2-COLUMN SECTION (Send Us a Message + Contact Info & Products)
         ======================================================== */}
      <section className="py-10 sm:py-14 lg:py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left Column (7 cols): Send Us a Message Card */}
            <div className="lg:col-span-7 bg-white rounded-3xl border-2 border-[#efd9ea] shadow-[0_8px_30px_rgba(123,45,142,0.06)] p-6 sm:p-8 lg:p-10">
              <div className="mb-6">
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#2d1238] tracking-tight">
                  Send Us a Message
                </h2>
                <p className="text-xs sm:text-sm text-stone-500 mt-1">
                  Fill in the details below and we&apos;ll get back to you.
                </p>
              </div>

              {error && (
                <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-center gap-2 animate-fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{error}</span>
                </div>
              )}

              {submitted ? (
                <div className="py-10 px-6 text-center bg-emerald-50/80 rounded-2xl border border-emerald-200 animate-fade-in">
                  <CheckCircle2 className="w-12 h-12 text-[#7b2d8e] mx-auto mb-3" />
                  <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#2d1238]">
                    Message Sent Successfully!
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-600 mt-2 max-w-md mx-auto leading-relaxed">
                    Thank you for reaching out to Zuhi Hijabs. Our customer care team has received your inquiry and will respond within 4 hours.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7b2d8e] hover:bg-[#8a3a9e] text-white text-xs font-semibold transition-all shadow-xs"
                  >
                    Send Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* Full Name Field */}
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5 uppercase tracking-wider">
                      Full Name *
                    </label>
                    <div className="relative rounded-xl border border-stone-200 bg-[#fefafc] focus-within:border-[#7b2d8e] focus-within:ring-2 focus-within:ring-[#7b2d8e]/20 transition-all">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                        <User className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="Your Name"
                        className="w-full pl-10 pr-4 py-3 text-xs sm:text-sm text-stone-800 bg-transparent placeholder-stone-400 focus:outline-none rounded-xl"
                      />
                    </div>
                  </div>

                  {/* Email Address Field */}
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5 uppercase tracking-wider">
                      Email Address *
                    </label>
                    <div className="relative rounded-xl border border-stone-200 bg-[#fefafc] focus-within:border-[#7b2d8e] focus-within:ring-2 focus-within:ring-[#7b2d8e]/20 transition-all">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                        <Mail className="w-4 h-4" />
                      </div>
                      <input
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="you@domain.com"
                        className="w-full pl-10 pr-4 py-3 text-xs sm:text-sm text-stone-800 bg-transparent placeholder-stone-400 focus:outline-none rounded-xl"
                      />
                    </div>
                  </div>

                  {/* Phone Number Field */}
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5 uppercase tracking-wider">
                      Phone Number *
                    </label>
                    <div className="relative rounded-xl border border-stone-200 bg-[#fefafc] focus-within:border-[#7b2d8e] focus-within:ring-2 focus-within:ring-[#7b2d8e]/20 transition-all">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                        <Phone className="w-4 h-4" />
                      </div>
                      <input
                        type="tel"
                        value={formData.phone}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, "").slice(0, 10);
                          setFormData({ ...formData, phone: val });
                        }}
                        maxLength={10}
                        placeholder="10-digit mobile number"
                        className="w-full pl-10 pr-4 py-3 text-xs sm:text-sm text-stone-800 bg-transparent placeholder-stone-400 focus:outline-none rounded-xl"
                      />
                    </div>
                  </div>

                  {/* How Can We Help Dropdown */}
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5 uppercase tracking-wider">
                      How Can We Help? *
                    </label>
                    <div className="relative rounded-xl border border-stone-200 bg-[#fefafc] focus-within:border-[#7b2d8e] focus-within:ring-2 focus-within:ring-[#7b2d8e]/20 transition-all">
                      <select
                        value={formData.topic}
                        onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                        className="w-full px-4 py-3 text-xs sm:text-sm text-stone-800 bg-transparent focus:outline-none rounded-xl appearance-none pr-10 cursor-pointer"
                      >
                        <option value="">Select a topic</option>
                        <option value="general">General Inquiry</option>
                        <option value="order">Order Status &amp; Delivery</option>
                        <option value="product">Product Quality &amp; Fabric</option>
                        <option value="wholesale">Bulk &amp; Wholesale Purchases</option>
                        <option value="feedback">Feedback &amp; Suggestions</option>
                      </select>
                      <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-stone-400">
                        <ChevronDown className="w-4 h-4" />
                      </div>
                    </div>
                  </div>

                  {/* Message Field */}
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1.5 uppercase tracking-wider">
                      Message *
                    </label>
                    <div className="relative rounded-xl border border-stone-200 bg-[#fefafc] focus-within:border-[#7b2d8e] focus-within:ring-2 focus-within:ring-[#7b2d8e]/20 transition-all">
                      <div className="absolute top-3.5 left-3.5 flex items-start pointer-events-none text-stone-400">
                        <MessageSquare className="w-4 h-4" />
                      </div>
                      <textarea
                        required
                        rows={4}
                        value={formData.message}
                        onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                        placeholder="Type your message here..."
                        className="w-full pl-10 pr-4 py-3 text-xs sm:text-sm text-stone-800 bg-transparent placeholder-stone-400 focus:outline-none rounded-xl resize-none"
                      />
                    </div>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 px-6 rounded-xl bg-[#7b2d8e] hover:bg-[#8a3a9e] active:bg-[#391043] text-white font-semibold text-xs sm:text-sm transition-all duration-200 flex items-center justify-center gap-2 shadow-sm hover:shadow-md disabled:opacity-60 disabled:cursor-not-allowed group mt-2"
                  >
                    {loading ? (
                      <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>Send Message</span>
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>

            {/* Right Column (5 cols): Contact Information + HD Products Showcase */}
            <div className="lg:col-span-5 space-y-6">
              {/* Contact Info Details */}
              <div className="bg-white rounded-3xl border-2 border-[#efd9ea] shadow-[0_8px_30px_rgba(123,45,142,0.06)] p-6 sm:p-8 space-y-5">
                <h3 className="font-serif text-2xl font-bold text-[#2d1238]">
                  Contact Information
                </h3>

                <div className="space-y-4 pt-1">
                  {/* Email */}
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-full border border-[#7b2d8e]/30 bg-[#f8edf5] text-[#7b2d8e] flex items-center justify-center shrink-0">
                      <Mail className="w-4 h-4 stroke-[2]" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">Email</p>
                      <a
                        href={`mailto:${storeSettings.storeEmail}`}
                        className="text-xs sm:text-sm font-semibold text-stone-800 hover:text-[#7b2d8e] transition-colors break-all"
                      >
                        {storeSettings.storeEmail}
                      </a>
                    </div>
                  </div>

                  {/* Phone */}
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-full border border-[#7b2d8e]/30 bg-[#f8edf5] text-[#7b2d8e] flex items-center justify-center shrink-0">
                      <Phone className="w-4 h-4 stroke-[2]" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">Phone</p>
                      <a
                        href={`tel:${storeSettings.storePhone.replace(/\s+/g, "")}`}
                        className="text-xs sm:text-sm font-semibold text-stone-800 hover:text-[#7b2d8e] transition-colors"
                      >
                        {storeSettings.storePhone}
                      </a>
                    </div>
                  </div>

                  {/* Hours */}
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-full border border-[#7b2d8e]/30 bg-[#f8edf5] text-[#7b2d8e] flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4 stroke-[2]" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">Hours</p>
                      <p className="text-xs sm:text-sm font-semibold text-stone-800">
                        {storeSettings.shopTimings}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Showcase image */}
              <div className="relative w-full aspect-[16/10] rounded-3xl overflow-hidden border-2 border-[#efd9ea] shadow-[0_8px_30px_rgba(123,45,142,0.06)] group bg-white">
                <Image
                  src={productsCardImg}
                  alt="Zuhi Hijabs printed and premium hijabs"
                  fill
                  priority
                  className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
                  sizes="(max-width: 1024px) 100vw, 500px"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================
          3. BOTTOM SECTION: QUICK ANSWERS (Matching User Image 1)
         ======================================================== */}
      <section className="py-12 sm:py-16 lg:py-20 bg-[#f7f5ed] border-t border-[#ece7dc] relative overflow-hidden">
        {/* Subtle Decorative Foliage Overlay in Corners */}
        <div className="absolute top-0 right-0 w-36 h-36 opacity-15 pointer-events-none bg-[radial-gradient(#016e01_1px,transparent_1px)] [background-size:14px_14px]" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          {/* Centered Heading */}
          <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12 space-y-2">
            <span className="text-[11px] uppercase tracking-[0.22em] font-semibold text-stone-400">
              ─── FREQUENTLY ASKED QUESTIONS ───
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#2d1238] tracking-tight">
              Quick Answers
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed max-w-lg mx-auto">
              Find answers to common questions about our products, shipping, returns and more.
            </p>
          </div>

          {/* 3 FAQ Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            {/* Card 1: Shipping & Delivery */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-[#efd9ea] hover:border-[#7b2d8e] shadow-[0_4px_16px_rgba(123,45,142,0.04)] hover:shadow-[0_12px_28px_rgba(123,45,142,0.12)] transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between group">
              <div>
                <div className="w-12 h-12 rounded-full border border-[#7b2d8e]/30 bg-[#f8edf5] text-[#7b2d8e] flex items-center justify-center mb-5 group-hover:scale-105 transition-transform">
                  <Truck className="w-5 h-5 stroke-[1.8]" />
                </div>
                <h3 className="font-serif text-lg sm:text-xl font-bold text-[#2d1238] mb-2 group-hover:text-[#7b2d8e] transition-colors">
                  Shipping &amp; Delivery
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed mb-6">
                  Learn about our shipping options, delivery times to your doorstep.
                </p>
              </div>
              <Link
                href="/about"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7b2d8e] hover:text-[#8a3a9e] transition-colors group/link self-start"
              >
                <span>Learn more</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover/link:translate-x-1" />
              </Link>
            </div>

            {/* Card 2: Product Information */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-[#efd9ea] hover:border-[#7b2d8e] shadow-[0_4px_16px_rgba(123,45,142,0.04)] hover:shadow-[0_12px_28px_rgba(123,45,142,0.12)] transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between group">
              <div>
                <div className="w-12 h-12 rounded-full border border-[#7b2d8e]/30 bg-[#f8edf5] text-[#7b2d8e] flex items-center justify-center mb-5 group-hover:scale-105 transition-transform">
                  <Leaf className="w-5 h-5 stroke-[1.8]" />
                </div>
                <h3 className="font-serif text-lg sm:text-xl font-bold text-[#2d1238] mb-2 group-hover:text-[#7b2d8e] transition-colors">
                  Product Information
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed mb-6">
                  Get details about our fabrics, sizes, care and styling.
                </p>
              </div>
              <Link
                href="/about"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7b2d8e] hover:text-[#8a3a9e] transition-colors group/link self-start"
              >
                <span>Learn more</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover/link:translate-x-1" />
              </Link>
            </div>

            {/* Card 3: Orders & Payments */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-[#efd9ea] hover:border-[#7b2d8e] shadow-[0_4px_16px_rgba(123,45,142,0.04)] hover:shadow-[0_12px_28px_rgba(123,45,142,0.12)] transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between group">
              <div>
                <div className="w-12 h-12 rounded-full border border-[#7b2d8e]/30 bg-[#f8edf5] text-[#7b2d8e] flex items-center justify-center mb-5 group-hover:scale-105 transition-transform">
                  <CreditCard className="w-5 h-5 stroke-[1.8]" />
                </div>
                <h3 className="font-serif text-lg sm:text-xl font-bold text-[#2d1238] mb-2 group-hover:text-[#7b2d8e] transition-colors">
                  Orders &amp; Payments
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed mb-6">
                  Find information on order status, payment methods and returns.
                </p>
              </div>
              <Link
                href="/about"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7b2d8e] hover:text-[#8a3a9e] transition-colors group/link self-start"
              >
                <span>Learn more</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover/link:translate-x-1" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
