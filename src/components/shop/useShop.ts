"use client";

import { useEffect, useRef, useState } from "react";
import type { CartItem } from "@/types";
import { fetchQuote, toLinePayload, type ApiError, type Quote, type QuoteInput } from "./shop-api";

/** True below the md breakpoint (767px). Starts false on the server and first paint. */
export function useIsMobile(query = "(max-width: 767px)") {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMobile(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return mobile;
}

export const COUPON_KEY = "lk_coupon";

export function readSavedCoupon(): string {
  try {
    return sessionStorage.getItem(COUPON_KEY) || "";
  } catch {
    return "";
  }
}
export function saveCoupon(code: string) {
  try {
    if (code) sessionStorage.setItem(COUPON_KEY, code);
    else sessionStorage.removeItem(COUPON_KEY);
  } catch {}
}

export type QuoteState =
  | { status: "idle" }
  | { status: "loading"; last?: Quote }
  | { status: "ready"; quote: Quote }
  | { status: "error"; error: ApiError; last?: Quote };

/** Server price for the cart (POST /api/quote), debounced and cancelled on change. Source of truth for totals. */
export function useQuote(cart: CartItem[], opts: Omit<QuoteInput, "items"> & { enabled?: boolean }, delay = 350) {
  const [state, setState] = useState<QuoteState>({ status: "idle" });
  const lastGood = useRef<Quote | undefined>(undefined);
  const [nonce, setNonce] = useState(0);
  const key = JSON.stringify({ items: toLinePayload(cart), ...opts, nonce });

  useEffect(() => {
    if (opts.enabled === false || cart.length === 0) {
      setState({ status: "idle" });
      return;
    }
    const ctrl = new AbortController();
    setState({ status: "loading", last: lastGood.current });
    const t = window.setTimeout(async () => {
      const { enabled: _e, ...rest } = opts;
      const r = await fetchQuote({ items: toLinePayload(cart), ...rest }, ctrl.signal);
      if (ctrl.signal.aborted) return;
      if (r.ok) {
        const { ok: _ok, ...q } = r;
        lastGood.current = q as Quote;
        setState({ status: "ready", quote: q as Quote });
      } else {
        setState({ status: "error", error: r, last: lastGood.current });
      }
    }, delay);
    return () => {
      ctrl.abort();
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { state, refresh: () => setNonce((n) => n + 1) };
}
