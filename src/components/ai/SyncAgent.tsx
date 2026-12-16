"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Signed-in customers only: keeps the server copy of her wishlist and bag up to date, which powers
 * wishlist alerts (price drop / almost sold out / back in stock) and bag reminders on WhatsApp.
 * Guests: does nothing beyond one /api/customers/me check. Never runs on admin pages.
 */
let started = false;
export function SyncAgent() {
  const path = usePathname();
  useEffect(() => {
    if (started || path?.startsWith("/admin")) return;
    started = true;
    let timer: ReturnType<typeof setInterval> | null = null;
    let lastWish = "";
    let lastCart = "";
    let cartChangedAt = 0;
    let cartSent = "";
    const read = (k: string) => {
      try {
        return localStorage.getItem(k) || "";
      } catch {
        return "";
      }
    };
    const post = (body: any) =>
      fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true }).catch(() => {});

    fetch("/api/customers/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((me) => {
        if (!me?.success || !me.customer?.phone) return;
        lastWish = read("zuhi_wishlist");
        lastCart = read("zuhi_cart");
        timer = setInterval(() => {
          const w = read("zuhi_wishlist");
          if (w !== lastWish) {
            lastWish = w;
            try {
              const list = JSON.parse(w || "[]");
              post({ type: "wishlist", slugs: list.map((x: any) => (typeof x === "string" ? x : x?.slug)).filter(Boolean) });
            } catch {}
          }
          const c = read("zuhi_cart");
          if (c !== lastCart) {
            lastCart = c;
            cartChangedAt = Date.now();
          }
          // a bag that stayed the same for a minute (and isn't at checkout) is worth a reminder later
          if (cartChangedAt && Date.now() - cartChangedAt > 60_000 && c !== cartSent && !location.pathname.startsWith("/checkout")) {
            cartSent = c;
            cartChangedAt = 0;
            try {
              const items = JSON.parse(c || "[]");
              if (items.length)
                post({
                  type: "cart",
                  items: items.map((i: any) => ({ name: i.product?.name, quantity: i.quantity })),
                  total: items.reduce((s: number, i: any) => s + (i.product?.price || 0) * (i.quantity || 1), 0),
                });
            } catch {}
          }
        }, 5000);
      })
      .catch(() => {});
    return () => {
      if (timer) clearInterval(timer);
      started = false;
    };
  }, [path]);
  return null;
}
