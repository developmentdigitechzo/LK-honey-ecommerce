"use client";

import { useEffect, useState } from "react";
import type { ProductLite, SkinProfile } from "@/lib/style-intel";

/* ----------------------------------------------------------- catalogue (one fetch per page view) */
type Catalog = { products: ProductLite[]; together: Record<string, Record<string, number>> };
let catalogPromise: Promise<Catalog> | null = null;

export function loadCatalog(): Promise<Catalog> {
  if (!catalogPromise) {
    catalogPromise = fetch("/api/style/catalog")
      .then((r) => r.json())
      .then((j) => ({ products: j.products || [], together: j.together || {} }))
      .catch(() => {
        catalogPromise = null;
        return { products: [], together: {} };
      });
  }
  return catalogPromise;
}

export function useCatalog() {
  const [cat, setCat] = useState<Catalog | null>(null);
  useEffect(() => {
    let alive = true;
    loadCatalog().then((c) => alive && setCat(c));
    return () => {
      alive = false;
    };
  }, []);
  return cat;
}

/* ----------------------------------------------------------- skin profile (this device only) */
const SKIN_KEY = "zuhi_skin";
export const SKIN_EVENT = "zuhi:skin";

export function readSkin(): SkinProfile | null {
  try {
    const p = JSON.parse(localStorage.getItem(SKIN_KEY) || "null");
    return p && p.depth && p.undertone ? p : null;
  } catch {
    return null;
  }
}

export function saveSkin(p: SkinProfile) {
  try {
    localStorage.setItem(SKIN_KEY, JSON.stringify(p));
    window.dispatchEvent(new Event(SKIN_EVENT));
  } catch {}
  // Signed-in customers: keep the tone (not the photo) so WhatsApp tips are personal. Silently ignored for guests.
  fetch("/api/style/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) }).catch(() => {});
}

export function clearSkin() {
  try {
    localStorage.removeItem(SKIN_KEY);
    window.dispatchEvent(new Event(SKIN_EVENT));
  } catch {}
}

export function useSkin() {
  const [skin, setSkin] = useState<SkinProfile | null>(null);
  useEffect(() => {
    const on = () => setSkin(readSkin());
    on();
    window.addEventListener(SKIN_EVENT, on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener(SKIN_EVENT, on);
      window.removeEventListener("storage", on);
    };
  }, []);
  return skin;
}

/* ----------------------------------------------------------- recently viewed (this device only) */
const VIEW_KEY = "zuhi_recent";
export function pushRecent(slug: string) {
  try {
    const arr: string[] = JSON.parse(localStorage.getItem(VIEW_KEY) || "[]");
    localStorage.setItem(VIEW_KEY, JSON.stringify([slug, ...arr.filter((s) => s !== slug)].slice(0, 12)));
  } catch {}
}
export function readRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(VIEW_KEY) || "[]");
  } catch {
    return [];
  }
}

export function cartSlugs(): string[] {
  try {
    return (JSON.parse(localStorage.getItem("zuhi_cart") || "[]") as any[]).map((i) => i?.product?.slug).filter(Boolean);
  } catch {
    return [];
  }
}
