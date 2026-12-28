"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, ShoppingBag, Store, User, type LucideIcon } from "lucide-react";
import { CombSearchIcon } from "@/components/brand/icons";
import { useCart } from "@/context/CartContext";

const TAB = "press flex h-16 min-w-12 flex-col items-center justify-end gap-1 border-0 bg-transparent p-0 pb-2 no-underline";

function TabFace({ icon: Icon, label, active }: { icon: LucideIcon | typeof CombSearchIcon; label: string; active: boolean }) {
  return (
    <>
      <span
        className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-fast ${
          active ? "bg-[var(--lk-leaf-tint)] text-ink" : "text-secondary"
        }`}
      >
        <Icon aria-hidden="true" className="size-6" strokeWidth={active ? 2.4 : 1.8} />
      </span>
      <span className={`text-xs leading-none ${active ? "font-bold text-ink" : "font-medium text-secondary"}`}>{label}</span>
    </>
  );
}

/** App-style tab bar below `lg`: Home · Shop · [Cart, raised] · Search · Account. Respects the safe area. */
export function MobileBottomBar() {
  const pathname = usePathname() || "/";
  const { totalItems, openCart, openSearch, isSearchOpen, isCartOpen } = useCart();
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

  // These pages rest a buy bar on top of the tab bar, which would cut a raised cart button in half.
  const hasBuyBar = pathname.startsWith("/product/") || pathname === "/cart";
  // While search or cart is open, that is where the shopper is: no page tab lights up.
  const overlayOpen = isSearchOpen || isCartOpen;
  const link = (href: string, label: string, icon: LucideIcon, here: boolean) => (
    <Link href={href} aria-current={here ? "page" : undefined} className={TAB}>
      <TabFace icon={icon} label={label} active={here && !overlayOpen} />
    </Link>
  );

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] shadow-med lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-5 px-1">
          {link("/", "Home", Home, pathname === "/")}
          {link("/shop", "Shop", Store, pathname.startsWith("/shop") || pathname.startsWith("/product/") || pathname.startsWith("/categor"))}
          <button
            type="button"
            onClick={openCart}
            aria-label={totalItems > 0 ? `Open cart, ${totalItems} item${totalItems === 1 ? "" : "s"}` : "Open cart"}
            className={TAB}
          >
            {/* Fly-to-cart target on phones (src/lib/fly-to-cart.ts). */}
            <span
              data-pulse={bump ? "true" : undefined}
              className={`cart-trigger-btn relative flex shrink-0 items-center justify-center rounded-full bg-ink text-cream ${hasBuyBar ? "size-10" : "-mt-6 size-14 shadow-med ring-4 ring-surface"}`}
            >
              <ShoppingBag aria-hidden="true" className="size-6" />
              {totalItems > 0 && (
                <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-honey px-1 text-xs font-bold tabular-nums text-ink ring-2 ring-surface">
                  {totalItems > 99 ? "99+" : totalItems}
                </span>
              )}
            </span>
            <span className={`text-xs leading-none ${isCartOpen ? "font-bold text-ink" : "font-medium text-secondary"}`}>Cart</span>
          </button>
          <button type="button" onClick={openSearch} aria-haspopup="dialog" className={TAB}>
            <TabFace icon={CombSearchIcon} label="Search" active={isSearchOpen} />
          </button>
          {link("/account", "Account", User, pathname.startsWith("/account") || pathname.startsWith("/login"))}
        </div>
      </nav>
      {/* Spacer so page content and the footer are never hidden behind the bar */}
      <div aria-hidden="true" className="pointer-events-none box-content h-16 w-full bg-ink pb-[env(safe-area-inset-bottom)] lg:hidden" />
    </>
  );
}
