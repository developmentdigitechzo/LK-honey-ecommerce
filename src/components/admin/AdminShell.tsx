"use client";
import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, Package, Tag, ShoppingCart,
  Users, Settings, LogOut, Leaf,
  Menu, X, MessageSquare, Sparkles, Star, Mail, Flame, Boxes, Image as ImageIcon, Film,
  MessageCircle, Megaphone, PenLine, ShieldCheck, MoreHorizontal, Gift,
} from "lucide-react";
import { useAdminAuth } from "@/context/AdminAuthContext";

// `section` must match lib/permissions.ts so each role only sees what it can open
const NAV = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/admin/dashboard", section: "dashboard" },
  { label: "WhatsApp & Automations", icon: MessageCircle, href: "/admin/whatsapp", section: "marketing" },
  { label: "AI Copilot", icon: Sparkles, href: "/admin/copilot", section: "marketing" },
  { label: "Zuhi Petals", icon: Gift, href: "/admin/loyalty", section: "marketing" },
  { label: "Popups & Bar", icon: Megaphone, href: "/admin/popups", section: "marketing" },
  { label: "Blog", icon: PenLine, href: "/admin/blog", section: "blog" },
  { label: "Products", icon: Package, href: "/admin/products", section: "catalog" },
  { label: "Combos", icon: Boxes, href: "/admin/combos", section: "catalog" },
  { label: "Hijab Bundles", icon: Gift, href: "/admin/bundles", section: "catalog" },
  { label: "Signature Spotlight", icon: Sparkles, href: "/admin/spotlight", section: "catalog" },
  { label: "Top Collection", icon: Film, href: "/admin/top-collection", section: "catalog" },
  { label: "Everyday Needs", icon: Flame, href: "/admin/everyday-needs", section: "catalog" },
  { label: "Banners & Images", icon: ImageIcon, href: "/admin/banners", section: "catalog" },
  { label: "Reviews", icon: Star, href: "/admin/reviews", section: "inbox" },
  { label: "Categories", icon: Tag, href: "/admin/categories", section: "catalog" },
  { label: "Orders", icon: ShoppingCart, href: "/admin/orders", section: "orders" },
  { label: "Customers", icon: Users, href: "/admin/customers", section: "orders" },
  { label: "Subscribers", icon: Mail, href: "/admin/subscribers", section: "marketing" },
  { label: "Inquiries", icon: MessageSquare, href: "/admin/messages", section: "inbox" },
  { label: "Audit Log", icon: ShieldCheck, href: "/admin/audit", section: "team" },
  { label: "Settings", icon: Settings, href: "/admin/settings", section: "settings" },
];

interface AdminShellProps { children: React.ReactNode; title?: string; }

// Every admin page renders its own AdminShell, so the sidebar is rebuilt on each navigation.
// Remember how far the menu was scrolled so clicking a lower item (Settings) does not jump it back to the top.
let savedNavScroll = 0;

export const AdminShell: React.FC<AdminShellProps> = ({ children, title }) => {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, loading } = useAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [denied, setDenied] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("denied") === "1") setDenied(true);
  }, []);

  useEffect(() => {
    if (!loading && !user) router.push("/admin/login");
  }, [user, loading, router]);

  const allowedNav = user ? NAV.filter((n) => !user.sections || user.sections.includes(n.section)) : [];
  const SHORT: Record<string, string> = { "/admin/dashboard": "Home", "/admin/orders": "Orders", "/admin/whatsapp": "WhatsApp", "/admin/products": "Products", "/admin/blog": "Blog", "/admin/messages": "Inbox" };
  const mobileTabs = ["/admin/dashboard", "/admin/orders", "/admin/whatsapp", "/admin/products", "/admin/blog", "/admin/messages"]
    .map((h) => allowedNav.find((n) => n.href === h))
    .filter(Boolean)
    .slice(0, 4)
    .map((n) => ({ ...(n as (typeof NAV)[number]), short: SHORT[(n as any).href] }));
  const currentLabel = allowedNav.find((n) => pathname === n.href || (n.href !== "/admin/dashboard" && pathname.startsWith(n.href)))?.label || "Zuhi Admin";

  const navReady = !loading && !!user;
  useLayoutEffect(() => {
    const el = navRef.current;
    if (!el) return;
    el.scrollTop = savedNavScroll;
    // make sure the current page's menu item is visible (e.g. after a full reload)
    const active = el.querySelector<HTMLElement>('[aria-current="page"]');
    if (active) {
      const top = active.offsetTop;
      const bottom = top + active.offsetHeight;
      if (top < el.scrollTop || bottom > el.scrollTop + el.clientHeight) {
        el.scrollTop = Math.max(0, top - (el.clientHeight - active.offsetHeight) / 2);
      }
    }
    savedNavScroll = el.scrollTop;
  }, [navReady, pathname]);

  if (loading || !user) return (
    <div className="min-h-screen bg-[#1c0a22] flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-[#7b2d8e] border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="h-screen bg-[#f6f2f7] flex overflow-hidden">
      {/* ── Mobile overlay ── */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ── Fixed Sidebar (Does NOT scroll with page; fits 100vh) ── */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-56 h-screen bg-[#1c0a22] flex flex-col justify-between shrink-0 transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0 lg:static lg:h-screen lg:z-auto no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden`}>
        {/* Logo (Top) */}
        <div className="flex items-center gap-3 px-5 py-5 border-b border-[#341a3a] shrink-0">
          <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shrink-0 overflow-hidden p-0.5 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/favicon-192x192.png" alt="Zuhi Hijabs" className="w-full h-full object-contain" />
          </div>
          <div>
            <p className="text-white text-sm font-bold leading-tight">Zuhi Hijabs</p>
            <p className="text-[#7d4e8a] text-[10px]">Premium Hijab Boutique</p>
          </div>
          <button className="lg:hidden ml-auto text-[#7d4e8a]" onClick={() => setSidebarOpen(false)}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Items (Middle) */}
        <nav ref={navRef} onScroll={(e) => { savedNavScroll = e.currentTarget.scrollTop; }} className="relative flex-1 px-3 py-4 space-y-0.5 overflow-y-auto no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {NAV.filter((n) => !user.sections || user.sections.includes(n.section)).map(({ label, icon: Icon, href }) => {
            const active = pathname === href || (href !== "/admin/dashboard" && pathname.startsWith(href));
            return (
              <Link key={href} href={href}
                aria-current={active ? "page" : undefined}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-150 group ${
                  active
                    ? "bg-[#7b2d8e] text-white shadow-[0_2px_8px_rgba(123,45,142,0.4)]"
                    : "text-[#a07fa8] hover:bg-[#26162a] hover:text-white"
                }`}>
                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-white" : "text-[#7d4e8a] group-hover:text-[#d58fc0]"}`} />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* User Card + Inline Logout Icon (Always Fixed at Bottom) */}
        <div className="p-3 border-t border-[#341a3a] shrink-0 bg-[#1c0a22]">
          <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-[#241328] border border-[#371f3d]">
            {/* Avatar */}
            <div className="w-8 h-8 rounded-lg bg-[#7b2d8e] flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-sm">
              {user.name ? user.name[0].toUpperCase() : "A"}
            </div>

            {/* User Name & Email */}
            <div className="min-w-0 flex-1">
              <p className="text-white text-xs font-bold truncate leading-tight">{user.name}</p>
              <p className="text-[#9c6ea8] text-[10px] truncate leading-tight mt-0.5">{user.roleLabel ? `${user.roleLabel} · ` : ""}{user.email}</p>
            </div>

            {/* Logout Icon Button (Circular Red) */}
            <button
              onClick={logout}
              title="Sign Out"
              aria-label="Sign Out"
              className="w-8 h-8 rounded-full bg-red-500/15 hover:bg-red-500/25 active:scale-95 text-red-400 hover:text-red-300 flex items-center justify-center transition-all shrink-0 cursor-pointer border border-red-500/25 shadow-xs"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main Content Area (Independent Scroll) ── */}
      <div className="flex-1 flex flex-col h-screen min-w-0 overflow-hidden">
        {/* Mobile app bar */}
        <div className="lg:hidden bg-white/90 backdrop-blur-xl border-b border-stone-200 px-2 pt-[env(safe-area-inset-top)] flex items-center gap-2 shrink-0 z-20 h-14">
          <button
            className="w-11 h-11 rounded-xl text-stone-600 hover:bg-stone-100 active:scale-95 flex items-center justify-center cursor-pointer transition-transform"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="flex-1 min-w-0 text-[15px] font-bold text-[#2d1238] truncate">{currentLabel}</span>
          <span className="w-9 h-9 rounded-full bg-[#7b2d8e] text-white text-xs font-bold flex items-center justify-center mr-1.5" title={user.email}>
            {user.name ? user.name[0].toUpperCase() : "A"}
          </span>
        </div>

        {/* Page content - SCROLLS INDEPENDENTLY */}
        <main className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 admin-safe-bottom">
          {denied && (
            <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <span>Your role ({user.roleLabel || "Staff"}) cannot open that section. Ask the Super Admin if you need access.</span>
              <button onClick={() => setDenied(false)} aria-label="Dismiss" className="p-1 rounded hover:bg-amber-100"><X className="w-4 h-4" /></button>
            </div>
          )}
          {children}
        </main>

        {/* Mobile bottom tab bar – the most-used sections within thumb reach */}
        <nav aria-label="Admin quick navigation" className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-xl border-t border-stone-200 shadow-[0_-8px_24px_-12px_rgba(28,10,34,0.25)] pb-[env(safe-area-inset-bottom)]">
          <div className="grid grid-cols-5 h-16">
            {mobileTabs.map(({ label, short, icon: Icon, href }) => {
              const active = pathname === href || (href !== "/admin/dashboard" && pathname.startsWith(href));
              return (
                <Link key={href} href={href} aria-current={active ? "page" : undefined} className="flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform">
                  <span className={`w-11 h-7 rounded-full flex items-center justify-center ${active ? "bg-[#f8edf5] text-[#7b2d8e]" : "text-stone-500"}`}>
                    <Icon className="w-5 h-5" strokeWidth={active ? 2.3 : 1.8} />
                  </span>
                  <span className={`text-[10px] ${active ? "font-bold text-[#7b2d8e]" : "font-medium text-stone-500"}`}>{short || label}</span>
                </Link>
              );
            })}
            <button onClick={() => setSidebarOpen(true)} className="flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform" aria-label="More sections">
              <span className="w-11 h-7 rounded-full flex items-center justify-center text-stone-500"><MoreHorizontal className="w-5 h-5" /></span>
              <span className="text-[10px] font-medium text-stone-500">More</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
};
