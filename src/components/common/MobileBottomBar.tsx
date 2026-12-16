"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, ShoppingBag, Store, User, type LucideIcon } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { BRAND, whatsappLink } from "@/config/brand";

/** WhatsApp glyph sized like a lucide icon. */
function WhatsAppIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor" className={className}>
      <path d="M12.04 2C6.55 2 2.1 6.45 2.1 11.94c0 1.75.46 3.46 1.33 4.97L2 22l5.22-1.37a9.9 9.9 0 0 0 4.82 1.23h.01c5.48 0 9.94-4.45 9.94-9.94A9.93 9.93 0 0 0 12.04 2Zm0 18.18h-.01a8.25 8.25 0 0 1-4.2-1.15l-.3-.18-3.1.81.83-3.02-.2-.31a8.23 8.23 0 0 1-1.26-4.39c0-4.56 3.71-8.27 8.28-8.27a8.27 8.27 0 0 1 8.26 8.28c0 4.56-3.71 8.23-8.3 8.23Zm4.53-6.19c-.25-.12-1.47-.72-1.7-.8-.23-.09-.39-.13-.56.12-.16.25-.64.8-.79.97-.14.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.16.04-.31-.02-.43-.06-.12-.56-1.35-.77-1.85-.2-.48-.41-.42-.56-.43h-.48a.92.92 0 0 0-.66.31c-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.57.12.16 1.75 2.67 4.24 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.17-.48-.29Z" />
    </svg>
  );
}

type Tab = { href: string; label: string; icon: LucideIcon | typeof WhatsAppIcon; active: boolean; external?: boolean };

/**
 * App-style bottom bar for phones (hidden on lg+):
 * Home · Shop · [Cart, raised] · WhatsApp · Account. Respects the safe area.
 */
export function MobileBottomBar() {
  const pathname = usePathname() || "/";
  const { totalItems, openCart } = useCart();
  const [bump, setBump] = useState(false);
  const prev = useRef(totalItems);

  useEffect(() => {
    if (totalItems > prev.current) {
      setBump(true);
      const t = setTimeout(() => setBump(false), 560);
      prev.current = totalItems;
      return () => clearTimeout(t);
    }
    prev.current = totalItems;
  }, [totalItems]);

  if (pathname.startsWith("/admin") || pathname.startsWith("/checkout")) return null;

  const left: Tab[] = [
    { href: "/", label: "Home", icon: Home, active: pathname === "/" },
    {
      href: "/shop",
      label: "Shop",
      icon: Store,
      active: pathname.startsWith("/shop") || pathname.startsWith("/product/") || pathname.startsWith("/categor"),
    },
  ];
  const right: Tab[] = [
    { href: whatsappLink(`Hi ${BRAND.shortName}, I'd like to know more about your honey.`), label: "WhatsApp", icon: WhatsAppIcon, active: false, external: true },
    { href: "/account", label: "Account", icon: User, active: pathname.startsWith("/account") || pathname.startsWith("/login") },
  ];

  const renderTab = (t: Tab) => {
    const inner = (
      <>
        <span
          className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-fast ${
            t.active ? "bg-honey-tint text-honey-deep" : "text-secondary"
          }`}
        >
          <t.icon className="size-5" />
        </span>
        <span className={`text-xs tracking-tight ${t.active ? "font-semibold text-ink" : "font-medium text-secondary"}`}>{t.label}</span>
      </>
    );
    const cls = "press flex h-full min-h-11 flex-col items-center justify-center gap-0.5";
    return t.external ? (
      <a key={t.label} href={t.href} target="_blank" rel="noopener noreferrer" className={cls}>
        {inner}
      </a>
    ) : (
      <Link key={t.label} href={t.href} aria-current={t.active ? "page" : undefined} className={cls}>
        {inner}
      </Link>
    );
  };

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-med backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-end px-1">
          {left.map(renderTab)}
          <span className="flex justify-center">
            <button
              type="button"
              onClick={openCart}
              aria-label={totalItems > 0 ? `Open cart, ${totalItems} item${totalItems === 1 ? "" : "s"}` : "Open cart"}
              data-pulse={bump ? "true" : undefined}
              className="press relative -mt-6 mb-2 flex size-14 items-center justify-center rounded-full bg-ink text-cream shadow-med ring-4 ring-surface"
            >
              <ShoppingBag className="size-6" />
              {totalItems > 0 && (
                <span className="absolute -right-0.5 -top-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-honey px-1 text-xs font-bold tabular-nums text-ink ring-2 ring-surface">
                  {totalItems > 99 ? "99+" : totalItems}
                </span>
              )}
            </button>
          </span>
          {right.map(renderTab)}
        </div>
      </nav>
      {/* Spacer so page content and the footer are never hidden behind the bar */}
      <div aria-hidden="true" className="pointer-events-none box-content h-16 w-full bg-ink pb-[env(safe-area-inset-bottom)] lg:hidden" />
    </>
  );
}
