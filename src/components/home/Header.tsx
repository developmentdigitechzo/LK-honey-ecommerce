"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Home, Info, Menu, PackageSearch, Phone, Search, ShoppingBag, Sparkles, Store, User } from "lucide-react";
import { IconButton } from "@astryxdesign/core/IconButton";
import { MobileNav } from "@astryxdesign/core/MobileNav";
import { SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { Logo, WhatsAppButton } from "@/components/brand";
import { useCart } from "@/context/CartContext";
import { AnnouncementTicker } from "@/components/common/AnnouncementTicker";
import { BRAND } from "@/config/brand";

export const NAV_LINKS = [
  { label: "Shop", href: "/shop", icon: Store },
  { label: "Honey", href: "/category/honey", icon: Sparkles },
  { label: "Honey Mixed Nuts", href: "/category/honey-mixed-nuts", icon: Sparkles },
  { label: "About", href: "/about", icon: Info },
  { label: "Contact", href: "/contact", icon: Phone },
  { label: "Track order", href: "/track-order", icon: PackageSearch },
] as const;

export interface HeaderProps {
  /**
   * Homepage mode: the bar floats transparently over the hero and turns solid
   * once the page scrolls. Height is reserved by a negative bottom margin so
   * the hero never shifts.
   */
  overlay?: boolean;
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
      <IconButton label={n > 0 ? `Wishlist, ${n} saved` : "Wishlist"} tooltip="Wishlist" variant="ghost" href="/wishlist" as={Link} icon={<Heart className="size-5" />} className={light ? "text-cream" : undefined} />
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

  const label = totalItems > 0 ? `Cart, ${totalItems} item${totalItems === 1 ? "" : "s"}` : "Cart";
  return (
    <span id="header-cart-btn" className="relative inline-flex">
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

export function Header({ overlay = false }: HeaderProps) {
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

  // Close the drawer on navigation.
  useEffect(() => setMenuOpen(false), [pathname]);

  const solid = !overlay || scrolled;

  return (
    <>
      <AnnouncementTicker />
      <header
        className={`sticky top-0 z-40 w-full transition-[background-color,box-shadow,border-color] duration-medium ease-standard ${
          overlay ? "-mb-16 md:-mb-20" : ""
        } ${solid ? "border-b border-border bg-surface/95 shadow-low backdrop-blur-md" : "border-b border-transparent bg-transparent"}`}
      >
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-3 sm:px-6 md:h-20 lg:px-8">
          {/* Mobile menu */}
          <span className="lg:hidden">
              <IconButton label="Open menu" variant="ghost" icon={<Menu className="size-5" />} onClick={() => setMenuOpen(true)} className={overlay && !solid ? "text-cream" : undefined} />
          </span>

            <Logo size="sm" withWordmark priority href="/" tone="ink" className="shrink-0" />

          {/* Desktop nav */}
          <nav aria-label="Main" className="ml-6 hidden flex-1 items-center gap-1 lg:flex">
            {NAV_LINKS.map((l) => {
              const active = isActive(pathname, l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={`group relative rounded-element px-3 py-2 text-sm font-medium transition-colors duration-fast ${
                    overlay
                      ? "text-ink hover:text-ink"
                      : active ? "text-ink" : "text-secondary hover:text-ink"
                  }`}
                >
                  {l.label}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-3 -bottom-0.5 h-0.5 origin-left rounded-full bg-honey transition-transform duration-medium ease-standard ${
                      active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                    }`}
                  />
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
            <IconButton label="Search" tooltip="Search" variant="ghost" icon={<Search className="size-5" />} onClick={openSearch} className={overlay && !solid ? "text-cream" : undefined} />
            <WishlistLink light={overlay && !solid} />
            <span className="hidden sm:inline-flex">
              <IconButton label="Account" tooltip="Account" variant="ghost" href="/account" as={Link} icon={<User className="size-5" />} className={overlay && !solid ? "text-cream" : undefined} />
            </span>
            <CartButton light={overlay && !solid} />
          </div>
        </div>
      </header>

      <MobileNav
        isOpen={menuOpen}
        onOpenChange={setMenuOpen}
        side="start"
        label="Menu"
        header={<Logo size="xs" withWordmark />}
      >
        <SideNavSection title="Shop" isHeaderHidden>
          <SideNavItem label="Home" href="/" as={Link} icon={<Home className="size-5" />} isSelected={pathname === "/"} />
          {NAV_LINKS.map((l) => (
            <SideNavItem
              key={l.href}
              label={l.label}
              href={l.href}
              as={Link}
              icon={<l.icon className="size-5" />}
              isSelected={isActive(pathname, l.href)}
            />
          ))}
        </SideNavSection>
        <SideNavSection title="You">
          <SideNavItem label="Wishlist" href="/wishlist" as={Link} icon={<Heart className="size-5" />} isSelected={pathname === "/wishlist"} />
          <SideNavItem label="Account" href="/account" as={Link} icon={<User className="size-5" />} isSelected={pathname.startsWith("/account")} />
        </SideNavSection>
        <div className="mt-6 flex flex-col gap-3 px-3 pb-6">
          <WhatsAppButton label="Order on WhatsApp" message={`Hi ${BRAND.shortName}, I'd like to place an order.`} isFullWidth />
          <a href={`tel:${BRAND.contact.phoneE164}`} className="text-center text-sm font-medium text-secondary underline-offset-4 hover:underline">
            {BRAND.contact.phoneDisplay}
          </a>
        </div>
      </MobileNav>
    </>
  );
}
