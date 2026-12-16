"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  Upload, RotateCcw, Check, Save, ExternalLink,
  Layers, Home, BookOpen, ShoppingBag, Grid, Phone, Lock,
  AlertCircle, Eye, RefreshCw, FileText
} from "lucide-react";

interface BannerConfig {
  key: string;
  title: string;
  page: "home" | "story" | "shop" | "category" | "blog" | "contact" | "login";
  section: string;
  description: string;
  recommendedSize: string;
  aspectRatio: string;
  defaultUrl: string;
}

const BANNER_CONFIGS: BannerConfig[] = [
  // ── HOME PAGE (8 Images) ──
  {
    key: "home_hero_blush",
    title: "Hero Shade 1 — Blush",
    page: "home",
    section: "Hero Section (Shade 1/4)",
    description: "First portrait shown in the Homepage Hero scroll-pinned shade story.",
    recommendedSize: "1536 × 1024 px (Landscape)",
    aspectRatio: "aspect-[3/2]",
    defaultUrl: "/images/zuhi/hero/hero-blush.webp",
  },
  {
    key: "home_hero_plum",
    title: "Hero Shade 2 — Plum",
    page: "home",
    section: "Hero Section (Shade 2/4)",
    description: "Second portrait shown in the Homepage Hero scroll-pinned shade story.",
    recommendedSize: "1536 × 1024 px (Landscape)",
    aspectRatio: "aspect-[3/2]",
    defaultUrl: "/images/zuhi/hero/hero-plum.webp",
  },
  {
    key: "home_hero_navy",
    title: "Hero Shade 3 — Navy",
    page: "home",
    section: "Hero Section (Shade 3/4)",
    description: "Third portrait shown in the Homepage Hero scroll-pinned shade story.",
    recommendedSize: "1536 × 1024 px (Landscape)",
    aspectRatio: "aspect-[3/2]",
    defaultUrl: "/images/zuhi/hero/hero-navy.webp",
  },
  {
    key: "home_hero_mauve",
    title: "Hero Shade 4 — Mauve",
    page: "home",
    section: "Hero Section (Shade 4/4)",
    description: "Fourth portrait shown in the Homepage Hero scroll-pinned shade story.",
    recommendedSize: "1536 × 1024 px (Landscape)",
    aspectRatio: "aspect-[3/2]",
    defaultUrl: "/images/zuhi/hero/hero-mauve.webp",
  },
  {
    key: "home_bundle_box",
    title: "Hijab Set Bundle Banner Image",
    page: "home",
    section: "Hijab Set Bundle Section",
    description: "Gift box / bundle banner image shown in the 'Hijab Set Bundle' value section on the homepage.",
    recommendedSize: "1200 × 800 px (Landscape)",
    aspectRatio: "aspect-[3/2]",
    defaultUrl: "/images/zuhi/bundle/bundle-box.webp",
  },
  {
    key: "home_story_image",
    title: "The Zuhi Story Portrait",
    page: "home",
    section: "The Zuhi Story Section",
    description: "Portrait shown beside 'Modest. Strong. Unapologetically You.' on the homepage.",
    recommendedSize: "1536 × 1024 px (Landscape)",
    aspectRatio: "aspect-[3/2]",
    defaultUrl: "/images/zuhi/story/story-model.webp",
  },
  {
    key: "home_brand_promise",
    title: "The Zuhi Standard / Promise Image",
    page: "home",
    section: "The Zuhi Standard Section",
    description: "Model photo shown in the 'Modest. Elegant. Uniquely You.' section.",
    recommendedSize: "800 × 1000 px (Portrait)",
    aspectRatio: "aspect-[4/5]",
    defaultUrl: "/images/zuhi-promise-model.jpg",
  },
  {
    key: "home_lifestyle_family",
    title: "A Drape for Every Occasion Image",
    page: "home",
    section: "Every Occasion Section",
    description: "Fabric drape photo shown beside 'A drape for every occasion'.",
    recommendedSize: "1200 × 800 px (Landscape)",
    aspectRatio: "aspect-[16/10]",
    defaultUrl: "/images/lifestyle-banner-bg.jpg",
  },
  {
    key: "home_community_bg",
    title: "Community Newsletter Banner Background",
    page: "home",
    section: "Footer Newsletter Section",
    description: "Soft background banner for the newsletter strip above the footer.",
    recommendedSize: "1920 × 500 px",
    aspectRatio: "aspect-[21/6]",
    defaultUrl: "/images/banners/banner_community.jpg",
  },

  // ── OUR STORY PAGE (4 Images: 1 Banner + 3 Story Chapters) ──
  {
    key: "story_banner",
    title: "Our Story Top Header Banner",
    page: "story",
    section: "Hero Header Banner",
    description: "Top header background banner on the Our Story page.",
    recommendedSize: "1920 × 700 px (Wide)",
    aspectRatio: "aspect-[16/7]",
    defaultUrl: "/images/about-banner.jpg",
  },
  {
    key: "story_chapter_1",
    title: "Chapter 1: The Beginning Image",
    page: "story",
    section: "Journey Timeline - 2022",
    description: "Photo for 2022: A dedicated space exclusively for hijabs.",
    recommendedSize: "900 × 650 px",
    aspectRatio: "aspect-[4/3]",
    defaultUrl: "/images/story-chapter-1-v2.jpg",
  },
  {
    key: "story_chapter_2",
    title: "Chapter 2: Handpicked Fabrics Image",
    page: "story",
    section: "Journey Timeline - Our Craft",
    description: "Photo for Our Craft: Handpicked, premium fabrics.",
    recommendedSize: "900 × 650 px",
    aspectRatio: "aspect-[4/3]",
    defaultUrl: "/images/story-chapter-2.jpg",
  },
  {
    key: "story_chapter_3",
    title: "Chapter 3: Loved by 10,000+ Hijabis Image",
    page: "story",
    section: "Journey Timeline - Today",
    description: "Photo for Today: Loved by 10,000+ Hijabis across India.",
    recommendedSize: "900 × 650 px",
    aspectRatio: "aspect-[4/3]",
    defaultUrl: "/images/story-chapter-3.jpg",
  },

  // ── SHOP PAGE (1 Banner) ──
  {
    key: "shop_banner",
    title: "Shop Main Header Banner",
    page: "shop",
    section: "Header Hero Banner",
    description: "Main header banner for the Shop Collection page.",
    recommendedSize: "1920 × 650 px",
    aspectRatio: "aspect-[16/6]",
    defaultUrl: "/images/banners/banner_shop.png",
  },

  // ── CATEGORIES PAGE (2 Banners) ──
  {
    key: "category_banner",
    title: "Categories Main Header Banner",
    page: "category",
    section: "Top Featured Banner",
    description: "Top banner for the All Categories page (Modest, Elegant & Unique).",
    recommendedSize: "1400 × 600 px",
    aspectRatio: "aspect-[16/8]",
    defaultUrl: "/images/banners/banner_categories.png",
  },
  {
    key: "category_bottom_banner",
    title: "A Drape for Every Occasion Banner",
    page: "category",
    section: "Bottom Lifestyle Banner",
    description: "Bottom occasion banner on the Categories page (Explore Our Lifestyle).",
    recommendedSize: "1200 × 800 px",
    aspectRatio: "aspect-[16/10]",
    defaultUrl: "/images/banners/category_drape_occasion.jpg",
  },

  // ── BLOG PAGE (1 Banner) ──
  {
    key: "blog_banner",
    title: "Blog & Journal Main Banner",
    page: "blog",
    section: "Top Journal Banner",
    description: "Main header banner for the Zuhi Journal and styling guides.",
    recommendedSize: "1920 × 600 px",
    aspectRatio: "aspect-[16/6]",
    defaultUrl: "/images/banners/banner_blog.png",
  },

  // ── CONTACT PAGE (2 Images) ──
  {
    key: "contact_banner",
    title: "Contact Top Header Banner",
    page: "contact",
    section: "Top Header Banner",
    description: "Main top banner for the Contact & Boutique Visit page.",
    recommendedSize: "1920 × 600 px",
    aspectRatio: "aspect-[16/6]",
    defaultUrl: "/images/banners/banner_contact.png",
  },
  {
    key: "contact_products_card",
    title: "Contact Support Card Image",
    page: "contact",
    section: "Inquiry Card Showcase",
    description: "Image beside the contact / inquiry form.",
    recommendedSize: "900 × 650 px",
    aspectRatio: "aspect-[4/3]",
    defaultUrl: "/images/banners/contact_products_card.jpg",
  },

  // ── LOGIN PAGE (2 Images) ──
  {
    key: "login_card_image",
    title: "Login Page Card Image",
    page: "login",
    section: "Auth Card Illustration",
    description: "Brand card on the login / signup page.",
    recommendedSize: "800 × 1000 px (4:5 Portrait)",
    aspectRatio: "aspect-[4/5]",
    defaultUrl: "/images/banners/login_card.jpg",
  },
  {
    key: "login_bg_banner",
    title: "Login Background Banner",
    page: "login",
    section: "Auth Page Backdrop",
    description: "Backdrop banner on the login screen.",
    recommendedSize: "1920 × 800 px",
    aspectRatio: "aspect-[16/7]",
    defaultUrl: "/images/banners/banner_login.jpg",
  },
];

const TABS = [
  { id: "all", label: "All Images", icon: Layers, count: BANNER_CONFIGS.length },
  { id: "home", label: "Home Page", icon: Home, count: BANNER_CONFIGS.filter(b => b.page === "home").length },
  { id: "story", label: "Our Story", icon: BookOpen, count: BANNER_CONFIGS.filter(b => b.page === "story").length },
  { id: "shop", label: "Shop", icon: ShoppingBag, count: BANNER_CONFIGS.filter(b => b.page === "shop").length },
  { id: "category", label: "Categories", icon: Grid, count: BANNER_CONFIGS.filter(b => b.page === "category").length },
  { id: "blog", label: "Blog", icon: FileText, count: BANNER_CONFIGS.filter(b => b.page === "blog").length },
  { id: "contact", label: "Contact", icon: Phone, count: BANNER_CONFIGS.filter(b => b.page === "contact").length },
  { id: "login", label: "Login Page", icon: Lock, count: BANNER_CONFIGS.filter(b => b.page === "login").length },
];

export default function AdminBannersPage() {
  const [activeTab, setActiveTab] = useState<string>("all");
  const [images, setImages] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [previewModalImg, setPreviewModalImg] = useState<{ title: string; url: string } | null>(null);

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    fetchImages();
  }, []);

  const fetchImages = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/site-images");
      const data = await res.json();
      if (data.success && data.images) {
        setImages(data.images);
      }
    } catch (err) {
      console.error("Failed to load site images:", err);
      showNotification("Failed to load images from server", "error");
    } finally {
      setLoading(false);
    }
  };

  const showNotification = (message: string, type: "success" | "error" = "success") => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification(null);
    }, 4000);
  };

  const handleImageChange = (key: string, url: string) => {
    setImages(prev => ({
      ...prev,
      [key]: url,
    }));
  };

  const handleResetToDefault = async (key: string, defaultUrl: string) => {
    handleImageChange(key, defaultUrl);
    try {
      await fetch("/api/site-images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ images: { [key]: defaultUrl } }),
      });
      showNotification("Reset and updated to default original image", "success");
    } catch {
      showNotification("Reset locally. Click Save All Changes to persist", "success");
    }
  };

  const handleSaveSingle = async (key: string, fallbackDefault: string) => {
    try {
      setSavingKey(key);
      const urlToSave = images[key] || fallbackDefault;
      const res = await fetch("/api/site-images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ images: { [key]: urlToSave } }),
      });
      const data = await res.json();
      if (data.success) {
        showNotification("Banner updated and saved live to website!", "success");
      } else {
        showNotification(data.error || "Failed to save banner", "error");
      }
    } catch (err: any) {
      showNotification(err.message || "Failed to save banner", "error");
    } finally {
      setSavingKey(null);
    }
  };

  const handleFileUpload = async (key: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      showNotification("File size exceeds 15MB limit", "error");
      return;
    }

    try {
      setUploadingKey(key);
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (data.success && data.url) {
        handleImageChange(key, data.url);
        // Instant Auto-Save into database
        try {
          await fetch("/api/site-images", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ images: { [key]: data.url } }),
          });
          showNotification("Image uploaded & saved live to website!", "success");
        } catch {
          showNotification("Image uploaded! Remember to click 'Save All Changes'", "success");
        }
      } else {
        showNotification(data.error || "Failed to upload image", "error");
      }
    } catch (err: any) {
      console.error("Upload error:", err);
      showNotification(err.message || "Failed to upload image", "error");
    } finally {
      setUploadingKey(null);
      if (fileInputRefs.current[key]) {
        fileInputRefs.current[key]!.value = "";
      }
    }
  };

  const handleSaveAll = async () => {
    try {
      setSaving(true);
      const res = await fetch("/api/site-images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ images }),
      });

      const data = await res.json();
      if (data.success) {
        showNotification("All banners and images saved and updated live on the website!", "success");
      } else {
        showNotification(data.error || "Failed to save images", "error");
      }
    } catch (err: any) {
      console.error("Save error:", err);
      showNotification(err.message || "Network error while saving", "error");
    } finally {
      setSaving(false);
    }
  };

  const filteredConfigs = activeTab === "all"
    ? BANNER_CONFIGS
    : BANNER_CONFIGS.filter(b => b.page === activeTab);

  return (
    <AdminShell title="Website Banners & Images">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-5 py-3.5 rounded-xl shadow-2xl text-white text-sm font-medium transition-all transform animate-in fade-in slide-in-from-top-3 ${
            notification.type === "success"
              ? "bg-[#7b2d8e] border border-emerald-400/40"
              : "bg-red-600 border border-red-400/40"
          }`}
        >
          {notification.type === "success" ? (
            <Check className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Preview Modal */}
      {previewModalImg && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewModalImg(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-[#1c111f] border border-[#462b4d] rounded-2xl overflow-hidden p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#462b4d] mb-4">
              <h3 className="text-white font-semibold text-lg">{previewModalImg.title}</h3>
              <button
                onClick={() => setPreviewModalImg(null)}
                className="text-gray-400 hover:text-white text-sm px-3 py-1 rounded-lg bg-[#351f3a]"
              >
                Close
              </button>
            </div>
            <div className="relative w-full max-h-[75vh] h-[550px] bg-black/40 rounded-xl overflow-hidden flex items-center justify-center">
              <Image
                src={previewModalImg.url}
                alt={previewModalImg.title}
                fill
                unoptimized
                className="object-contain"
              />
            </div>
            <div className="mt-3 text-xs text-gray-400 truncate">
              URL: <span className="text-emerald-400">{previewModalImg.url}</span>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Top Header Card */}
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-[#e7d8eb] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#7b2d8e]/10 text-[#7b2d8e] text-xs font-bold uppercase tracking-wider mb-2">
              <Layers className="w-3.5 h-3.5" />
              <span>Dynamic Media Manager</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#200f24] tracking-tight">
              Website Banners & Images
            </h1>
            <p className="text-sm text-[#644a6b] mt-1.5 max-w-2xl">
              Change any banner, journey chapter, founder photo, or section card across Zuhi Hijabs.
              Upload a new image or paste a URL, then click <strong>&quot;Save All Changes&quot;</strong> to apply instantly.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={fetchImages}
              disabled={loading}
              title="Refresh images from database"
              className="p-2.5 rounded-xl border border-[#dcd2de] text-[#593e60] hover:bg-[#f6f2f7] transition-colors"
            >
              <RefreshCw className={`w-5 h-5 ${loading ? "animate-spin" : ""}`} />
            </button>

            <button
              onClick={handleSaveAll}
              disabled={saving}
              className="flex items-center gap-2.5 px-6 py-3 rounded-xl bg-[#7b2d8e] hover:bg-[#3c1147] text-white font-semibold text-sm shadow-[0_4px_14px_rgba(123,45,142,0.3)] transition-all hover:shadow-[0_6px_20px_rgba(123,45,142,0.4)] disabled:opacity-50"
            >
              {saving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Saving Changes...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save All Changes</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[#e0d2e4] no-scrollbar">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
                  active
                    ? "bg-[#7b2d8e] text-white shadow-sm font-semibold"
                    : "bg-white text-[#644a6b] hover:bg-[#f0e6f2] hover:text-[#200f24] border border-[#e7d8eb]"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full ${
                    active ? "bg-white/20 text-white" : "bg-[#f2ecf4] text-[#593e60]"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Loading Skeleton */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-[#e7d8eb] p-5 space-y-4 animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-2/3" />
                <div className="h-44 bg-gray-100 rounded-xl" />
                <div className="h-10 bg-gray-200 rounded-xl" />
              </div>
            ))}
          </div>
        ) : (
          /* Cards Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredConfigs.map((config) => {
              const currentUrl = images[config.key] || config.defaultUrl;
              const isDefault = currentUrl === config.defaultUrl;
              const isUploading = uploadingKey === config.key;
              const isSaving = savingKey === config.key;

              return (
                <div
                  key={config.key}
                  className="bg-white rounded-2xl border border-[#e7d8eb] hover:border-[#cdb0d4] shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group"
                >
                  {/* Card Header */}
                  <div className="p-5 pb-3">
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#7b2d8e] bg-[#7b2d8e]/10 px-2.5 py-0.5 rounded-full">
                        {config.section}
                      </span>
                      <span className="text-[11px] text-[#87718c] bg-[#f6f2f7] px-2 py-0.5 rounded-md font-mono">
                        {config.recommendedSize}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[#200f24] group-hover:text-[#7b2d8e] transition-colors leading-snug">
                      {config.title}
                    </h3>
                    <p className="text-xs text-[#745a7a] mt-1 line-clamp-2 leading-relaxed">
                      {config.description}
                    </p>
                  </div>

                  {/* Image Preview Box */}
                  <div className="px-5 py-2">
                    <div
                      className={`relative w-full ${config.aspectRatio} max-h-[220px] rounded-xl overflow-hidden bg-[#2a1a2e] border border-[#dcd2de] group/img cursor-pointer`}
                      onClick={() => setPreviewModalImg({ title: config.title, url: currentUrl })}
                    >
                      <Image
                        src={currentUrl}
                        alt={config.title}
                        fill
                        unoptimized
                        className="object-cover object-top transition-transform duration-300 group-hover/img:scale-105"
                      />

                      {/* Hover Overlay */}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/70 text-white text-xs font-medium backdrop-blur-sm">
                          <Eye className="w-3.5 h-3.5" />
                          <span>Click to Zoom</span>
                        </span>
                      </div>

                      {/* Loading state indicator on upload */}
                      {isUploading && (
                        <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center gap-2 text-white text-xs">
                          <div className="w-6 h-6 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                          <span>Uploading & Saving...</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions & Inputs */}
                  <div className="p-5 pt-3 space-y-3 bg-[#fbf9fb] border-t border-[#f2ecf4] mt-3">
                    
                    {/* URL Input */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#644a6b] uppercase tracking-wider">
                        Image URL / File Path:
                      </label>
                      <input
                        type="text"
                        value={currentUrl}
                        onChange={(e) => handleImageChange(config.key, e.target.value)}
                        placeholder="/images/... or https://..."
                        className="w-full text-xs font-mono px-3 py-2 rounded-lg bg-white border border-[#dcd2de] focus:border-[#7b2d8e] focus:ring-1 focus:ring-[#7b2d8e] text-[#200f24] truncate outline-none transition-all"
                      />
                    </div>

                    {/* Button Controls */}
                    <div className="flex items-center gap-2 pt-1">
                      {/* Hidden File Input */}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/jpg,image/webp"
                        ref={(el) => {
                          fileInputRefs.current[config.key] = el;
                        }}
                        onChange={(e) => handleFileUpload(config.key, e)}
                        className="hidden"
                      />

                      {/* Upload Button */}
                      <button
                        type="button"
                        onClick={() => fileInputRefs.current[config.key]?.click()}
                        disabled={isUploading}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#7b2d8e] hover:bg-[#3c1147] text-white text-xs font-semibold shadow-sm transition-all disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isUploading ? "Uploading..." : "Upload New Image"}</span>
                      </button>

                      {/* Save Card Button */}
                      <button
                        type="button"
                        onClick={() => handleSaveSingle(config.key, config.defaultUrl)}
                        disabled={isSaving}
                        title="Save this banner to database"
                        className="flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#200f24] hover:bg-[#3c1147] text-white text-xs font-semibold shadow-sm transition-all disabled:opacity-50"
                      >
                        {isSaving ? (
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        <span>Save</span>
                      </button>

                      {/* Reset to Default Button */}
                      {!isDefault && (
                        <button
                          type="button"
                          onClick={() => handleResetToDefault(config.key, config.defaultUrl)}
                          title="Reset to default original image"
                          className="flex items-center justify-center p-2 rounded-xl bg-white hover:bg-[#ffeded] text-[#992222] border border-[#eec2c2] hover:border-[#cc4444] transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom Action Card (Flows naturally at bottom of page; does NOT float or block cards) */}
        <div className="bg-white border border-[#e7d8eb] rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4 mt-6">
          <div className="flex items-center gap-3 text-[#593e60] text-xs sm:text-sm">
            <div className="w-2.5 h-2.5 rounded-full bg-[#7b2d8e] shrink-0" />
            <p>
              Changes are updated live across the website when you click <strong>Save All Changes</strong> or the individual <strong>Save</strong> button on any card.
            </p>
          </div>

          <button
            onClick={handleSaveAll}
            disabled={saving}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#7b2d8e] hover:bg-[#3c1147] text-white font-semibold text-xs sm:text-sm shadow-sm transition-all disabled:opacity-50 shrink-0"
          >
            {saving ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save All Changes</span>
              </>
            )}
          </button>
        </div>

      </div>
    </AdminShell>
  );
}
