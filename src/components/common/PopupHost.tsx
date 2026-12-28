"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { safeHref } from "@/lib/safe-url";
import { usePathname } from "next/navigation";
import { Bell, Check, Gift } from "lucide-react";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Text } from "@astryxdesign/core/Text";
import { BRAND } from "@/config/brand";

/**
 * Shows the popups built in Admin → Popups & Bar (/api/popups).
 * Picks the first live popup matching this page and visitor, waits for its trigger
 * (delay / scroll depth / exit intent) and respects its frequency.
 * Never shows on admin or checkout. Nothing is shown unless the admin created a popup.
 */
type Popup = {
  id: string;
  type: "whatsapp_optin" | "offer" | "announcement" | "push_optin";
  title: string;
  text: string;
  buttonText: string;
  buttonLink?: string;
  couponCode?: string;
  trigger: "delay" | "scroll" | "exit";
  triggerValue: number;
  pages: "all" | "home" | "shop" | "product" | "custom";
  customPaths?: string;
  audience: "all" | "new" | "returning";
  frequencyDays: number;
};

const KEY = "lk_popup";
const ls = {
  get(k: string) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
};
const ss = {
  get(k: string) {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      sessionStorage.setItem(k, v);
    } catch {}
  },
};

function pageMatches(p: Popup, path: string) {
  if (p.pages === "all") return true;
  if (p.pages === "home") return path === "/";
  if (p.pages === "shop") return path.startsWith("/shop") || path.startsWith("/category");
  if (p.pages === "product") return path.startsWith("/product/");
  return (p.customPaths || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .some((c) => path === c || path.startsWith(c.endsWith("/") ? c : c + "/"));
}

function pushAskable() {
  try {
    return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && Notification.permission === "default";
  } catch {
    return false;
  }
}

function b64ToBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Registers /sw.js, asks permission and stores the subscription. Throws a friendly message on failure. */
async function subscribePush() {
  const k = await fetch("/api/push/key")
    .then((r) => r.json())
    .catch(() => null);
  if (!k?.publicKey) throw new Error("Notifications are not switched on yet.");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("No problem. You can allow notifications later from your browser.");
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(k.publicKey) }));
  const r = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ subscription: sub.toJSON() }),
  });
  if (!r.ok) throw new Error("Could not save. Please try again.");
}

function eligible(p: Popup, path: string, returning: boolean) {
  if (!pageMatches(p, path)) return false;
  if (p.type === "push_optin" && !pushAskable()) return false;
  if (p.audience === "new" && returning) return false;
  if (p.audience === "returning" && !returning) return false;
  if (ls.get(`${KEY}_done_${p.id}`)) return false;
  if (p.frequencyDays === 0) return !ss.get(`${KEY}_${p.id}`);
  const last = Number(ls.get(`${KEY}_${p.id}`) || 0);
  return Date.now() - last > p.frequencyDays * 86_400_000;
}

const track = (id: string, event: "view" | "convert") =>
  fetch("/api/popups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, event }) }).catch(() => {});

export function PopupHost() {
  const path = usePathname() || "/";
  const [popups, setPopups] = useState<Popup[] | null>(null);
  const [show, setShow] = useState<Popup | null>(null);
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false); // consent is never pre-ticked
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [err, setErr] = useState("");
  const returning = useRef(false);
  const blocked = path.startsWith("/admin") || path.startsWith("/checkout");

  useEffect(() => {
    returning.current = !!ls.get(`${KEY}_seen`);
    ls.set(`${KEY}_seen`, "1");
    fetch("/api/popups")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setPopups(Array.isArray(d?.popups) ? d.popups : []))
      .catch(() => setPopups([]));
  }, []);

  useEffect(() => {
    if (!popups || blocked || show || ss.get(`${KEY}_shown_page`) === path) return;
    const p = popups.find((x) => eligible(x, path, returning.current));
    if (!p) return;
    let done = false;
    const open = () => {
      if (done) return;
      done = true;
      ss.set(`${KEY}_shown_page`, path);
      ss.set(`${KEY}_${p.id}`, "1");
      ls.set(`${KEY}_${p.id}`, String(Date.now()));
      setState("idle");
      setErr("");
      setShow(p);
      track(p.id, "view");
    };
    if (p.trigger === "delay") {
      const t = setTimeout(open, Math.max(0, p.triggerValue) * 1000);
      return () => clearTimeout(t);
    }
    if (p.trigger === "scroll") {
      const onScroll = () => {
        const h = document.documentElement;
        const pct = ((h.scrollTop + window.innerHeight) / Math.max(1, h.scrollHeight)) * 100;
        if (pct >= Math.max(5, p.triggerValue)) open();
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      return () => window.removeEventListener("scroll", onScroll);
    }
    // Exit intent: pointer leaves through the top on desktop; on phones fall back to 25 s.
    const onLeave = (e: MouseEvent) => {
      if (e.clientY <= 0) open();
    };
    document.addEventListener("mouseout", onLeave);
    const mobile = window.matchMedia("(max-width: 1023px)").matches ? setTimeout(open, 25_000) : undefined;
    return () => {
      document.removeEventListener("mouseout", onLeave);
      if (mobile) clearTimeout(mobile);
    };
  }, [popups, path, blocked, show]);

  if (!show || blocked) return null;

  const close = () => setShow(null);
  const markDone = () => {
    ls.set(`${KEY}_done_${show.id}`, "1");
    track(show.id, "convert");
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    if (phone.replace(/\D/g, "").length !== 10) return setErr("Enter your 10-digit mobile number.");
    if (!consent) return setErr("Please tick the box so we can message you.");
    setState("sending");
    try {
      const r = await fetch("/api/optin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, consent: true, source: `popup:${show.id}` }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.success) throw new Error(d.error || "Could not save");
      setState("done");
      markDone();
    } catch (ex) {
      setState("error");
      setErr(ex instanceof Error ? ex.message : "Something went wrong. Please try again.");
    }
  };

  const allowPush = async () => {
    setErr("");
    setState("sending");
    try {
      await subscribePush();
      setState("done");
      markDone();
    } catch (ex) {
      setState("error");
      setErr(ex instanceof Error ? ex.message : "Something went wrong.");
    }
  };

  const done = state === "done";

  return (
    <Dialog isOpen onOpenChange={(o) => !o && close()} width={440} padding={6} purpose={show.type === "whatsapp_optin" ? "form" : "info"}>
      <DialogHeader
        title={done ? "You're in" : show.title}
        onOpenChange={(o) => !o && close()}
        startContent={
          <span aria-hidden="true" className="inline-flex size-10 items-center justify-center rounded-full bg-honey-tint text-honey-deep">
            {done ? <Check className="size-5" /> : show.type === "push_optin" ? <Bell className="size-5" /> : <Gift className="size-5" />}
          </span>
        }
      />
      <div className="mt-3 flex flex-col gap-4">
        {done ? (
          <>
            <Text color="secondary">
              {show.type === "push_optin" ? "We'll only notify you about new arrivals and offers." : `Thank you. ${BRAND.shortName} will message you on WhatsApp.`}
            </Text>
            {show.couponCode && (
              <div className="rounded-container border-2 border-dashed border-champagne bg-honey-tint p-4 text-center">
                <p className="m-0 text-xs font-semibold uppercase tracking-widest text-honey-deep">Your code</p>
                <p className="m-0 mt-1 select-all font-serif text-3xl font-bold text-ink">{show.couponCode}</p>
                <p className="m-0 mt-1 text-xs text-secondary">Apply it at checkout.</p>
              </div>
            )}
            <Button label="Shop honey" variant="primary" href="/shop" as={Link} width="100%" onClick={close} />
          </>
        ) : (
          <>
            {show.text && <Text color="secondary">{show.text}</Text>}
            {show.type === "push_optin" ? (
              <>
                {err && (
                  <p role="alert" className="m-0 text-sm text-error-text">
                    {err}
                  </p>
                )}
                <Button label={show.buttonText || "Allow notifications"} variant="primary" width="100%" isLoading={state === "sending"} onClick={allowPush} />
                <Button label="Not now" variant="ghost" width="100%" onClick={close} />
              </>
            ) : show.type === "whatsapp_optin" ? (
              <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
                <TextInput
                  label="WhatsApp number"
                  value={phone}
                  onChange={(v) => setPhone(v.replace(/\D/g, "").slice(0, 10))}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="10-digit mobile number"
                  status={err ? { type: "error", message: err } : undefined}
                  width="100%"
                />
                <CheckboxInput
                  label={`I agree to receive WhatsApp messages from ${BRAND.name}. Reply STOP anytime.`}
                  value={consent}
                  onChange={(v: boolean) => setConsent(v)}
                />
                <Button type="submit" label={show.buttonText || "Join"} variant="primary" width="100%" isLoading={state === "sending"} />
              </form>
            ) : (
              <>
                {show.couponCode && (
                  <p className="m-0 text-center text-sm text-secondary">
                    Use code <b className="select-all text-ink">{show.couponCode}</b> at checkout
                  </p>
                )}
                <Button
                  label={show.buttonText || "Shop now"}
                  variant="primary"
                  href={safeHref(show.buttonLink) || "/shop"}
                  as={Link}
                  width="100%"
                  onClick={() => {
                    markDone();
                    close();
                  }}
                />
              </>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
