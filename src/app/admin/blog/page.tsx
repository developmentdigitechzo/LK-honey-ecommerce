"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useApi } from "@/components/admin/ui";
import { contentToBlocks, contentPlainText, toEditorHtml } from "@/lib/rich-html";
import { RichEditor } from "./RichEditor";
import {
  FileText,
  Plus,
  ExternalLink,
  X,
  UploadCloud,
  Send,
  Eye,
  Pencil,
  Trash2,
  Search,
  ImagePlus,
  Bold as BoldIcon,
  Italic as ItalicIcon,
  Underline as UnderlineIcon,
  Strikethrough as StrikethroughIcon,
  List as ListIcon,
  ListOrdered,
  Quote as QuoteIcon,
  Minus,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Table as TableIcon,
  Link2,
  Unlink,
  RemoveFormatting,
  ShoppingBag,
  Undo2,
  Redo2,
  Check,
  Calendar,
  Tag,
  Clock,
  ChevronDown,
  Loader2,
  FileEdit,
  Sparkles,
} from "lucide-react";

export type BlogPost = {
  id?: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  featureImage: string;
  category: string;
  tags?: string[] | string;
  status: "draft" | "scheduled" | "published";
  publishAt?: string;
  metaTitle?: string;
  metaDescription?: string;
  updatedAt?: string;
  createdAt?: string;
  author?: string;
};

const EMPTY_POST: BlogPost = {
  slug: "",
  title: "",
  excerpt: "",
  content: "",
  featureImage: "",
  category: "Styling Guides",
  tags: [],
  status: "published",
  publishAt: new Date().toISOString(),
  metaTitle: "",
  metaDescription: "",
  author: "Zuhi Style Editor",
};

const SUGGESTED_CATEGORIES = [
  "Styling Guides",
  "Fabric & Care",
  "Eid & Festive",
  "Trend Perspectives",
  "Brand Stories",
];

// Helper to calculate approximate reading time
function getReadingTime(text: string): string {
  const words = contentPlainText(text || "").split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.ceil(words / 180));
  return `${mins} min read`;
}

// Format date nicely e.g. "23 Nov 2026"
function formatDisplayDate(d?: string): string {
  if (!d) return "Today";
  const date = new Date(d);
  if (isNaN(date.getTime())) return d;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// Helper to convert date to YYYY-MM-DD for date input
function toDateInputVal(d?: string): string {
  if (!d) return new Date().toISOString().split("T")[0];
  const date = new Date(d);
  if (isNaN(date.getTime())) return new Date().toISOString().split("T")[0];
  return date.toISOString().split("T")[0];
}

export default function BlogAdminCMS() {
  const { call, say, ToastView } = useApi();
  const [posts, setPosts] = useState<BlogPost[] | null>(null);
  const [categories, setCategories] = useState<string[]>(SUGGESTED_CATEGORIES);
  const [searchQuery, setSearchQuery] = useState("");

  // Form State
  const [formOpen, setFormOpen] = useState(false);
  const [editPost, setEditPost] = useState<BlogPost>(EMPTY_POST);
  const [isSlugCustomized, setIsSlugCustomized] = useState(false);
  const [busy, setBusy] = useState<string>("");

  // Preview Modal State
  const [previewPost, setPreviewPost] = useState<BlogPost | null>(null);

  // AI Modal State

  // Refs
  const formRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load posts
  const loadPosts = useCallback(async () => {
    const data = await call("/api/admin/blog");
    if (data?.posts) {
      setPosts(data.posts);
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        setCategories(data.categories);
      }
    }
  }, [call]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  // Sync title with slug & SEO unless manually detached
  const handleTitleChange = (val: string) => {
    setEditPost((prev) => {
      const updated = { ...prev, title: val };
      if (!isSlugCustomized) {
        updated.slug = val
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 80);
      }
      return updated;
    });
  };

  // Upload Cover Image
  const handleFileUpload = async (file: File) => {
    setBusy("upload");
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await res.json();
      if (!d.success) throw new Error(d.error || "Upload failed");
      setEditPost((prev) => ({ ...prev, featureImage: d.url }));
      say("ok", "Cover image uploaded successfully!");
    } catch (err: any) {
      say("err", err.message || "Failed to upload image");
    } finally {
      setBusy("");
    }
  };

  // AI Draft Article via OpenAI (/api/admin/ai kind: "blog")
  const handleAiDraftBlog = async () => {
    const topic = (editPost.title || "").trim();
    if (topic.length < 5) {
      say("err", "First enter a short Article Title / Topic (at least 5 characters), then click AI Draft.");
      return;
    }
    setBusy("ai-draft");
    try {
      const res = await call("/api/admin/ai", {
        body: { kind: "blog", topic, keywords: editPost.category || "" },
      });
      if (!res?.success || !res.draft) {
        throw new Error(res?.error || "Could not generate blog draft.");
      }
      const d = res.draft;
      setEditPost((prev) => ({
        ...prev,
        title: d.title || prev.title,
        slug: (!isSlugCustomized && d.slug) ? d.slug : prev.slug,
        excerpt: d.excerpt || prev.excerpt,
        metaTitle: d.metaTitle || prev.metaTitle,
        metaDescription: d.metaDescription || prev.metaDescription,
        content: d.content ? toEditorHtml(String(d.content)) : prev.content,
      }));
      say("ok", "AI drafted your article, summary & SEO fields! Review and edit before publishing.");
    } catch (err: any) {
      say("err", err?.message || "AI draft failed.");
    } finally {
      setBusy("");
    }
  };

  // Save / Publish
  const handleSave = async (status: "published" | "draft") => {
    if (!editPost.title.trim()) {
      say("err", "Article Title is required.");
      return;
    }
    if (!editPost.slug.trim()) {
      say("err", "URL Slug is required.");
      return;
    }

    setBusy(status);
    const postPayload = {
      ...editPost,
      status,
      publishAt: editPost.publishAt || new Date().toISOString(),
      metaTitle: editPost.metaTitle || `${editPost.title} | Zuhi Hijabs`,
      metaDescription: editPost.metaDescription || editPost.excerpt || editPost.title,
    };

    const res = await call("/api/admin/blog", { body: postPayload });
    setBusy("");

    if (res?.success) {
      say("ok", status === "published" ? "Article published successfully! 🎉" : "Draft saved successfully.");
      setFormOpen(false);
      setEditPost(EMPTY_POST);
      setIsSlugCustomized(false);
      loadPosts();
    }
  };

  // Delete
  const handleDelete = async (post: BlogPost) => {
    if (!confirm(`Are you sure you want to delete "${post.title}"?`)) return;
    const res = await call(`/api/admin/blog?id=${post.id}`, { method: "DELETE" });
    if (res?.success) {
      say("ok", "Article deleted successfully.");
      loadPosts();
    }
  };

  // Edit existing post
  const handleEditClick = (post: BlogPost) => {
    setEditPost({ ...post, content: toEditorHtml(post.content || "") });
    setIsSlugCustomized(true);
    setFormOpen(true);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  // Metrics computation
  const metrics = useMemo(() => {
    if (!posts) return { total: 0, styling: 0, fabric: 0, festive: 0 };
    const published = posts.filter((p) => p.status === "published" || !p.status);
    const styling = posts.filter((p) => (p.category || "").toLowerCase().includes("styling")).length;
    const fabric = posts.filter((p) => (p.category || "").toLowerCase().includes("fabric")).length;
    const festive = posts.filter((p) => (p.category || "").toLowerCase().includes("festive") || (p.category || "").toLowerCase().includes("eid")).length;

    return {
      total: published.length,
      styling,
      fabric,
      festive,
    };
  }, [posts]);

  // Filtered posts based on search query
  const filteredPosts = useMemo(() => {
    if (!posts) return [];
    if (!searchQuery.trim()) return posts;
    const q = searchQuery.toLowerCase();
    return posts.filter(
      (p) =>
        (p.title || "").toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q) ||
        (p.author || "").toLowerCase().includes(q) ||
        (p.excerpt || "").toLowerCase().includes(q)
    );
  }, [posts, searchQuery]);

  return (
    <AdminShell>
      <div className="space-y-7 pb-16 max-w-7xl mx-auto">
        {/* =========================================================================
            HEADER: CMS Top bar with Breadcrumb, Title & Top Actions
            ========================================================================= */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-amber-700 mb-1">
              <FileText className="w-3.5 h-3.5 text-amber-600" />
              <span>Content Management System</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#2d1238] tracking-tight">
              Blog Posts &amp; Publishing CMS
            </h1>
            <p className="text-xs sm:text-sm text-stone-500 mt-1 max-w-2xl">
              Write, edit, and manage articles, styling guides, and fashion perspectives for the public website.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => window.open("/blog", "_blank")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer"
            >
              <ExternalLink className="w-4 h-4 text-stone-500" />
              <span>View Live Journal</span>
            </button>
            <button
              onClick={() => {
                setEditPost({ ...EMPTY_POST, publishAt: new Date().toISOString() });
                setIsSlugCustomized(false);
                setFormOpen(true);
                setTimeout(() => {
                  formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                }, 50);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2d1238] hover:bg-[#1a0821] text-white text-xs sm:text-sm font-bold transition-all shadow-md cursor-pointer hover:shadow-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Write New Article</span>
            </button>
          </div>
        </div>

        {/* =========================================================================
            CREATE & PUBLISH NEW ARTICLE FORM (Collapsible Panel)
            ========================================================================= */}
        {formOpen && (
          <div
            ref={formRef}
            className="bg-white rounded-3xl border-2 border-amber-400/80 p-5 sm:p-7 shadow-sm transition-all duration-300 relative space-y-6"
          >
            {/* Form Header */}
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
                  <FileEdit className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#2d1238]">
                    {editPost.id ? "Edit Article" : "Create & Publish New Article"}
                  </h2>
                  <p className="text-[11px] text-stone-400">
                    Fill in details below to publish directly to the Zuhi Style Journal.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAiDraftBlog}
                  disabled={busy !== ""}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#7b2d8e] to-[#b1276f] text-white text-xs font-bold shadow-xs hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
                >
                  {busy === "ai-draft" ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Drafting...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" /> AI Draft Article
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    setFormOpen(false);
                    setEditPost(EMPTY_POST);
                  }}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
                  title="Close form"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Row 1: Article Title, Category, URL Slug */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Article Title <span className="text-amber-600">*</span>
                </label>
                <input
                  type="text"
                  value={editPost.title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="e.g. Essential Silk & Satin Care Guide"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/15 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Category / Keyword <span className="text-amber-600">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    list="category-suggestions"
                    value={editPost.category}
                    onChange={(e) => setEditPost({ ...editPost, category: e.target.value })}
                    placeholder="e.g. Styling Guides, Fabric Care"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/15 transition-all"
                  />
                  <datalist id="category-suggestions">
                    {categories.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                  URL Slug <span className="text-amber-600">*</span>
                </label>
                <input
                  type="text"
                  value={editPost.slug}
                  onChange={(e) => {
                    setIsSlugCustomized(true);
                    setEditPost({ ...editPost, slug: e.target.value });
                  }}
                  placeholder="e.g. essential-silk-satin-care-guide"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white text-sm font-mono text-stone-700 placeholder:text-stone-400 focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/15 transition-all"
                />
              </div>
            </div>

            {/* Row 2: Publish Date */}
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Publish Date
              </label>
              <div className="relative max-w-sm">
                <input
                  type="date"
                  value={toDateInputVal(editPost.publishAt)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditPost({
                      ...editPost,
                      publishAt: val ? new Date(val).toISOString() : new Date().toISOString(),
                    });
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white text-sm text-stone-800 focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/15 transition-all"
                />
              </div>
            </div>

            {/* Row 3: Cover Image URL / Upload File */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-stone-700">
                  Cover Image URL / Upload File
                </label>
                <span className="text-[11px] font-semibold text-amber-700">
                  Recommended: 1200 × 675 px (16:9) or 1200 × 630 px
                </span>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch gap-2.5">
                <input
                  type="text"
                  value={editPost.featureImage}
                  onChange={(e) => setEditPost({ ...editPost, featureImage: e.target.value })}
                  placeholder="https://... or /uploads/... or upload file"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/15 transition-all"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={busy === "upload"}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs sm:text-sm font-bold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                >
                  {busy === "upload" ? (
                    <Loader2 className="w-4 h-4 animate-spin text-amber-700" />
                  ) : (
                    <UploadCloud className="w-4 h-4 text-amber-700" />
                  )}
                  <span>Upload Image</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                />
              </div>

              {/* Cover Image Preview Thumbnail */}
              {editPost.featureImage && (
                <div className="mt-3 flex items-center gap-3 p-2.5 rounded-xl bg-stone-50 border border-stone-200 max-w-md">
                  <div className="w-16 h-10 rounded-lg overflow-hidden bg-stone-200 shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={editPost.featureImage}
                      alt="Cover Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 text-xs">
                    <p className="font-semibold text-stone-700 truncate">{editPost.featureImage}</p>
                    <p className="text-[11px] text-emerald-600 font-medium">Ready for publishing</p>
                  </div>
                  <button
                    onClick={() => setEditPost({ ...editPost, featureImage: "" })}
                    className="p-1 text-stone-400 hover:text-red-600 rounded-md transition-colors"
                    title="Remove image"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Row 4: Short Summary / Excerpt */}
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Short Summary / Excerpt <span className="text-amber-600">*</span>
              </label>
              <textarea
                rows={3}
                value={editPost.excerpt}
                onChange={(e) => setEditPost({ ...editPost, excerpt: e.target.value })}
                placeholder="Provide a brief compelling summary displayed on article cards..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/15 transition-all"
              />
            </div>

            {/* =========================================================================
                SEO METADATA CONTAINER (with Google Search Snippet Preview)
                ========================================================================= */}
            <div className="bg-[#faf8f7] border border-stone-200/90 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-stone-200/70 pb-3">
                <div className="flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold flex items-center justify-center">
                    @
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-[#2d1238]">
                    Search Engine Optimization (SEO Metadata)
                  </span>
                </div>
                <span className="text-[11px] text-stone-400 italic">
                  Defaults will auto-fill from Title &amp; Excerpt if left empty
                </span>
              </div>

              {/* SEO Inputs Side by Side */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-stone-700">SEO Meta Title</label>
                    <span
                      className={`text-[10px] ${
                        (editPost.metaTitle || "").length > 60 ? "text-red-500 font-bold" : "text-stone-400"
                      }`}
                    >
                      {(editPost.metaTitle || "").length}/60
                    </span>
                  </div>
                  <input
                    type="text"
                    value={editPost.metaTitle || ""}
                    onChange={(e) => setEditPost({ ...editPost, metaTitle: e.target.value })}
                    placeholder={`Default: ${editPost.title || "Article Title"} | Zuhi Hijabs`}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 bg-white text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/15 transition-all"
                  />
                  <p className="text-[11px] text-stone-400 mt-1">Recommended: 50–60 characters</p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-stone-700">SEO Meta Description</label>
                    <span
                      className={`text-[10px] ${
                        (editPost.metaDescription || "").length > 160 ? "text-red-500 font-bold" : "text-stone-400"
                      }`}
                    >
                      {(editPost.metaDescription || "").length}/160
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    value={editPost.metaDescription || ""}
                    onChange={(e) => setEditPost({ ...editPost, metaDescription: e.target.value })}
                    placeholder="Default: Auto-populates from Short Summary / Excerpt..."
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/15 transition-all"
                  />
                  <p className="text-[11px] text-stone-400 mt-1">Recommended: 150–160 characters</p>
                </div>
              </div>

              {/* Google Snippet Live Card */}
              <div className="bg-white border border-stone-200 rounded-xl p-3.5 sm:p-4 shadow-2xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                  Google Search Snippet Preview
                </p>
                <h3 className="text-base sm:text-lg font-medium text-[#1a0dab] hover:underline cursor-pointer leading-snug">
                  {editPost.metaTitle || (editPost.title ? `${editPost.title} | Zuhi Hijabs` : "Article Title | Zuhi Hijabs")}
                </h3>
                <p className="text-[#006621] text-xs font-mono mt-0.5">
                  https://zuhihijabs.in/blog/{editPost.slug || "article-slug"}
                </p>
                <p className="text-xs text-stone-600 mt-1 line-clamp-2 leading-relaxed">
                  {editPost.metaDescription ||
                    editPost.excerpt ||
                    "Compelling article summary and styling guide for modest fashion queens..."}
                </p>
              </div>
            </div>

            {/* =========================================================================
                ARTICLE BODY CONTENT & RICH TOOLBAR
                ========================================================================= */}
            <RichEditor
              value={editPost.content}
              onChange={(html) => setEditPost((prev) => ({ ...prev, content: html }))}
              say={say}
            />

            {/* Form Footer Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-stone-100">
              <button
                type="button"
                onClick={() => handleSave("draft")}
                disabled={busy !== ""}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-stone-300 hover:bg-stone-50 text-stone-700 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                {busy === "draft" ? "Saving..." : "Save Draft"}
              </button>

              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setEditPost(EMPTY_POST);
                  }}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-600 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSave("published")}
                  disabled={busy !== ""}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#2d1238] hover:bg-[#1a0821] text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition-all cursor-pointer disabled:opacity-50"
                >
                  {busy === "published" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>Publish Article</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================================
            METRICS / STAT CARDS (4 Columns)
            ========================================================================= */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Total Published
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-stone-900 mt-2">
              {metrics.total}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Styling Guides
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-amber-600 mt-2">
              {metrics.styling}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Fabric &amp; Care
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-[#7b2d8e] mt-2">
              {metrics.fabric}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 shadow-2xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Eid &amp; Festive
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold text-stone-800 mt-2">
              {metrics.festive}
            </p>
          </div>
        </div>

        {/* =========================================================================
            SEARCH BAR
            ========================================================================= */}
        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search article title, category, author..."
            className="w-full pl-11 pr-4 py-3 rounded-2xl border border-stone-200 bg-white text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-[#7b2d8e] focus:ring-2 focus:ring-[#7b2d8e]/15 shadow-2xs transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* =========================================================================
            ARTICLES TABLE
            ========================================================================= */}
        <div className="bg-white rounded-2xl border border-stone-200 shadow-2xs overflow-hidden">
          {/* Table Header */}
          <div className="grid grid-cols-12 gap-4 px-5 py-3.5 bg-stone-50/80 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
            <div className="col-span-12 sm:col-span-4">Article Title</div>
            <div className="hidden sm:block sm:col-span-2">Category</div>
            <div className="hidden sm:block sm:col-span-2">Date &amp; Read Time</div>
            <div className="col-span-12 sm:col-span-4 text-right">Actions</div>
          </div>

          {/* Table Body */}
          {!posts ? (
            <div className="p-8 text-center text-sm text-stone-400">Loading articles...</div>
          ) : filteredPosts.length === 0 ? (
            <div className="p-12 text-center text-stone-500 space-y-2">
              <FileText className="w-8 h-8 text-stone-300 mx-auto" />
              <p className="font-semibold text-sm">No articles found</p>
              <p className="text-xs text-stone-400">
                {searchQuery ? "Try a different search term." : "Click 'Write New Article' to create your first guide."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {filteredPosts.map((post) => {
                const readTime = getReadingTime(post.content || "");
                const displayDate = formatDisplayDate(post.publishAt || post.updatedAt);

                return (
                  <div
                    key={post.id || post.slug}
                    className="grid grid-cols-12 gap-4 px-5 py-4 items-center hover:bg-[#faf7f9]/60 transition-colors"
                  >
                    {/* Column 1: Image Thumbnail + Title + Excerpt */}
                    <div className="col-span-12 sm:col-span-4 flex items-center gap-3.5 min-w-0">
                      <div className="w-16 h-12 rounded-lg bg-stone-100 border border-stone-200/80 overflow-hidden shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={post.featureImage || "/images/zuhi/cat-modal-hijabs.svg"}
                          alt={post.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-bold text-sm text-[#2d1238] hover:text-[#7b2d8e] transition-colors truncate">
                          {post.title}
                        </h3>
                        <p className="text-xs text-stone-400 truncate mt-0.5">
                          {post.excerpt || post.content?.slice(0, 80) || "No summary provided."}
                        </p>
                        {/* Mobile visible category & date */}
                        <div className="sm:hidden flex items-center gap-2 mt-1.5">
                          <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                            {post.category}
                          </span>
                          <span className="text-[10px] text-stone-400">{displayDate}</span>
                        </div>
                      </div>
                    </div>

                    {/* Column 2: Category Pill */}
                    <div className="hidden sm:block sm:col-span-2">
                      <span className="inline-flex items-center px-3 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-200/80 font-bold text-[11px] uppercase tracking-wider">
                        {post.category || "General"}
                      </span>
                    </div>

                    {/* Column 3: Date & Read Time */}
                    <div className="hidden sm:block sm:col-span-2">
                      <p className="text-xs font-semibold text-stone-800">{displayDate}</p>
                      <p className="text-[11px] text-stone-400 mt-0.5">{readTime}</p>
                    </div>

                    {/* Column 4: Actions (Preview, Edit, Delete) */}
                    <div className="col-span-12 sm:col-span-4 flex items-center justify-end gap-1.5 flex-nowrap">
                      <button
                        onClick={() => setPreviewPost(post)}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-orange-200 bg-orange-50/50 hover:bg-orange-100 text-orange-700 text-xs font-semibold transition-colors cursor-pointer"
                        title="Preview Article"
                      >
                        <Eye className="w-3.5 h-3.5 text-orange-600" />
                        <span>Preview</span>
                      </button>

                      <button
                        onClick={() => handleEditClick(post)}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-semibold transition-colors cursor-pointer"
                        title="Edit Article"
                      >
                        <Pencil className="w-3.5 h-3.5 text-stone-500" />
                        <span>Edit</span>
                      </button>

                      <button
                        onClick={() => handleDelete(post)}
                        className="shrink-0 p-2 rounded-lg border border-red-200 hover:bg-red-50 text-red-600 transition-colors cursor-pointer"
                        title="Delete Article"
                      >
                        <Trash2 className="w-4 h-4 shrink-0" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* =========================================================================
            PREVIEW MODAL (When clicking Preview on any article)
            ========================================================================= */}
        {previewPost && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
          >
            <div className="relative w-full max-w-3xl max-h-[90vh] bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col">
              {/* Modal Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-[#7b2d8e]" />
                  <span className="text-sm font-bold text-[#2d1238]">Article Live Preview</span>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={`/blog/${previewPost.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#7b2d8e] hover:underline"
                  >
                    Open in new tab <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    onClick={() => setPreviewPost(null)}
                    className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-400 hover:text-stone-700 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-6 sm:p-8 overflow-y-auto space-y-6">
                {previewPost.featureImage && (
                  <div className="w-full aspect-[16/9] rounded-2xl overflow-hidden bg-stone-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewPost.featureImage}
                      alt={previewPost.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div>
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-200/80 font-bold text-[11px] uppercase tracking-wider mb-2">
                    {previewPost.category}
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-[#2d1238] leading-tight">
                    {previewPost.title}
                  </h1>
                  <p className="text-xs text-stone-400 mt-2">
                    Published {formatDisplayDate(previewPost.publishAt)} · {getReadingTime(previewPost.content)} · By {previewPost.author || "Zuhi Style Editor"}
                  </p>
                </div>

                <div className="border-t border-stone-100 pt-6 zuhi-prose text-stone-700">
                  {contentToBlocks(previewPost.content || "").map((b, idx) =>
                    b.type === "html" ? (
                      <div key={idx} dangerouslySetInnerHTML={{ __html: b.html }} />
                    ) : (
                      <div
                        key={idx}
                        className="my-4 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-center gap-2"
                      >
                        <ShoppingBag className="w-4 h-4 text-amber-700" />
                        <span>Embedded Product Card: <strong>{b.slug}</strong></span>
                      </div>
                    )
                  )}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-4 bg-stone-50 border-t border-stone-100 flex justify-end">
                <button
                  onClick={() => setPreviewPost(null)}
                  className="px-5 py-2 rounded-xl bg-[#2d1238] text-white text-xs font-bold cursor-pointer"
                >
                  Close Preview
                </button>
              </div>
            </div>
          </div>
        )}

        {ToastView}
      </div>
    </AdminShell>
  );
}
