"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Info, Menu, MessageCircle, Newspaper, PackageSearch, Phone, ShoppingBag, Store, User, X, Nut } from "lucide-react";
import { IconButton } from "@astryxdesign/core/IconButton";
import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { Logo } from "@/components/brand";
import { useCart } from "@/context/CartContext";
import "@/components/shop/search-field.css";
import { CombSearchIcon } from "@/components/brand/icons";
import { AnnouncementTicker } from "@/components/common/AnnouncementTicker";
import { DESKTOP_QUERY, useMediaQuery } from "@/components/common/useMediaQuery";
import { BRAND, whatsappLink } from "@/config/brand";

export const NAV_LINKS = [
  { label: "Shop", href: "/shop", icon: Store },
  { label: "Honey Mixed Nuts", href: "/category/honey-mixed-nuts", icon: Nut },
  { label: "About", href: "/about", icon: Info },
  { label: "Contact", href: "/contact", icon: Phone },
  { label: "Track order", href: "/track-order", icon: PackageSearch },
] as const;

const MENU_LINKS = [
  ...NAV_LINKS,
  { label: "Journal", href: "/blog", icon: Newspaper },
  { label: "Wishlist", href: "/wishlist", icon: Heart },
  { label: "Account", href: "/account", icon: User },
] as const;

export interface HeaderProps {
  /**
   * Homepage mode: the bar floats transparently over the hero and turns solid
   * once the page scrolls. Height is reserved by a negative bottom margin so
   * the hero never shifts.
   */
  overlay?: boolean;
  /** Overlay text/tint tone. Homepage uses dark; a light hero uses light. */
  overlayTone?: "dark" | "light";
}

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Wishlist heart with a count; visible on phones too (it used to be reachable only from the menu). */
function WishlistLink({ light = false }: { light?: boolean }) {
  const { wishlistCount, isHydrated } = useCart();
  const n = isHydrated ? wishlistCount : 0;
  return (
    <span className="relative inline-flex">
      <IconButton label={n > 0 ? `Wishlist, ${n} saved` : "Wishlist"} tooltip="Wishlist" variant="ghost" href="/wishlist" as={Link} icon={<Heart className="size-5" />} className={`max-lg:size-12 ${light ? "text-cream" : ""}`} />
      {n > 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-honey px-1 text-xs font-bold leading-none tabular-nums text-ink ring-2 ring-surface"
        >
          {n > 9 ? "9+" : n}
        </span>
      )}
    </span>
  );
}

/** Cart count with a bump when items are added (transform only). */
function CartButton({ light = false }: { light?: boolean }) {
  const { totalItems, openCart } = useCart();
  const [pulse, setPulse] = useState(false);
  const prev = useRef(totalItems);

  useEffect(() => {
    if (totalItems > prev.current) {
      setPulse(true);
      const t = setTimeout(() => setPulse(false), 560);
      prev.current = totalItems;
      return () => clearTimeout(t);
    }
    prev.current = totalItems;
  }, [totalItems]);

  // The id is the fly-to-cart target, so it exists only where this button is visible; phones use the tab bar's cart.
  const isDesktop = useMediaQuery(DESKTOP_QUERY, true);
  const label = totalItems > 0 ? `Cart, ${totalItems} item${totalItems === 1 ? "" : "s"}` : "Cart";
  return (
    <span id={isDesktop ? "header-cart-btn" : undefined} className="relative hidden lg:inline-flex">
      <IconButton label={label} tooltip="Cart" variant="ghost" icon={<ShoppingBag className="size-5" />} onClick={openCart} className={light ? "text-cream" : undefined} />
      {totalItems > 0 && (
        <span
          aria-hidden="true"
          data-pulse={pulse ? "true" : undefined}
          className="pointer-events-none absolute -right-0.5 -top-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-honey px-1 text-xs font-bold tabular-nums leading-5 text-ink ring-2 ring-surface"
        >
          {totalItems > 99 ? "99+" : totalItems}
        </span>
      )}
    </span>
  );
}

export function Header({ overlay = false, overlayTone = "dark" }: HeaderProps) {
  const pathname = usePathname() || "/";
  const { openSearch } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // "/" opens search, as the key hint on the button says; never while someone is typing or a dialog is open.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if ((e.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable='true'], dialog, [role='dialog']")) return;
      e.preventDefault();
      openSearch();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openSearch]);

  // Close the menu on navigation.
  useEffect(() => setMenuOpen(false), [pathname]);

  /** Over the dark homepage photo: everything in the bar is light. */
  const lightText = overlay && !scrolled && overlayTone === "dark";
  const lightOverlay = overlay && !scrolled && overlayTone === "light";
  const lightClass = lightText ? "text-cream" : undefined;

  return (
    <>
      <AnnouncementTicker />
      <header
        className={`sticky top-0 z-40 w-full border-b transition-[background-color,box-shadow,border-color] duration-medium ease-standard ${
          overlay ? "-mb-16 md:-mb-20" : ""
        } ${
          lightText
            ? "border-transparent bg-origin-border bg-gradient-to-b from-ink/70 to-transparent"
            : lightOverlay
              ? "border-transparent bg-cream/85 backdrop-blur-sm"
              : "border-border bg-surface"
        }`}
      >
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-4 sm:px-6 md:h-20 lg:px-8">
          <span className="-ml-3 lg:hidden">
            <IconButton label="Open menu" variant="ghost" icon={<Menu className="size-6" />} onClick={() => setMenuOpen(true)} className={`size-12 ${lightText ? "text-cream" : ""}`} />
          </span>

          <Logo size="sm" withWordmark priority href="/" tone={lightText ? "cream" : "ink"} className="shrink-0" />

          <nav aria-label="Main" className="ml-6 hidden flex-1 items-center gap-1 lg:flex">
            {NAV_LINKS.map((l) => {
              const active = isActive(pathname, l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={`group relative rounded-element px-3 py-3 text-base font-medium no-underline transition-colors duration-fast ${
                    lightText ? "text-cream" : active ? "text-ink" : "text-secondary hover:text-ink"
                  }`}
                >
                  {l.label}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-3 bottom-1 h-0.5 origin-left rounded-full bg-honey transition-transform duration-medium ease-standard ${
                      active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                    }`}
                  />
                </Link>
              );
            })}
          </nav>

          <div className="-mr-3 ml-auto flex items-center gap-1 lg:mr-0">
            {/* Search, account and cart live in the bottom tab bar below lg. */}
            <span className="hidden lg:inline-flex">
              <button type="button" onClick={openSearch} aria-haspopup="dialog" aria-keyshortcuts="/" className="lk-sf-open" data-light={lightText || undefined}>
                <CombSearchIcon />
                Search
                <kbd aria-hidden="true">/</kbd>
              </button>
            </span>
            <WishlistLink light={lightText} />
            <span className="hidden lg:inline-flex">
              <IconButton label="Account" tooltip="Account" variant="ghost" href="/account" as={Link} icon={<User className="size-5" />} className={lightClass} />
            </span>
            <CartButton light={lightText} />
          </div>
        </div>
      </header>

      <BottomSheet isOpen={menuOpen} onOpenChange={setMenuOpen} label="Menu" height="hug" padding={0}>
        <div className="flex flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between">
            <p className="lk-display-4 m-0 text-ink">Menu</p>
            <IconButton label="Close menu" variant="ghost" icon={<X className="size-5" />} onClick={() => setMenuOpen(false)} className="-mr-3 size-12" />
          </div>
          <nav aria-label="Menu links">
            <ul className="m-0 list-none p-0">
              {MENU_LINKS.map((l) => {
                const active = isActive(pathname, l.href);
                return (
                  <li key={l.href} className="border-t border-border">
                    <Link
                      href={l.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setMenuOpen(false)}
                      className={`press flex min-h-12 items-center gap-4 rounded-element px-2 py-1 text-lg no-underline ${
                        active ? "bg-[var(--lk-leaf-tint)] font-bold text-ink" : "font-medium text-ink"
                      }`}
                    >
                      <l.icon aria-hidden="true" className="size-5 text-secondary" />
                      {l.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
            <a href={`tel:${BRAND.contact.phoneE164}`} className="press flex min-h-12 items-center justify-center gap-2 rounded-element border border-border text-base font-semibold text-ink no-underline">
              <Phone aria-hidden="true" className="size-5" />
              Call
            </a>
            <a
              href={whatsappLink(`Hi ${BRAND.shortName}, I'd like to place an order.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="press flex min-h-12 items-center justify-center gap-2 rounded-element bg-ink text-base font-semibold text-cream no-underline"
            >
              <MessageCircle aria-hidden="true" className="size-5" />
              WhatsApp
            </a>
          </div>
        </div>
      </BottomSheet>
    </>
  );
}
