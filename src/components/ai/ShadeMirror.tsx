"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Camera, ImageUp, Palette, ShieldCheck, Sparkles, RotateCcw, ShoppingBag, Check, X, Loader2, Wand2 } from "lucide-react";
import { HijabDrape, FACE } from "./HijabDrape";
import { useCatalog, saveSkin, useSkin } from "./useStyle";
import { analyzeSkin, bestShades, shadeOf, UNDERTONE_TEXT, DEPTH_TEXT, isAddOn, type Depth, type Undertone, type SkinProfile, type ProductLite } from "@/lib/style-intel";
import { useCart } from "@/context/CartContext";

type Mode = "idle" | "camera" | "photo" | "manual";
type Status = { tone: "idle" | "live" | "busy" | "ok" | "warn"; text: string };

const REASONS: Record<string, string> = {
  too_dark: "It's a bit dark. Face a window or a light and try again.",
  too_bright: "Too much light on your face. Step back from the light and try again.",
  no_face: "We couldn't see your face clearly in the oval. Move a little closer and try again.",
  colour_cast: "The light is tinting your skin (yellow/blue bulb). Try daylight, or pick your tone manually.",
};

const MANUAL_DEPTHS: { key: Depth; label: string; swatch: string }[] = [
  { key: "light", label: "Fair / light", swatch: "#f1d2c0" },
  { key: "medium", label: "Wheatish / medium", swatch: "#cf9f7c" },
  { key: "deep", label: "Dusky / deep", swatch: "#8a5a3f" },
];
const MANUAL_UNDERTONES: { key: Undertone; label: string; hint: string }[] = [
  { key: "warm", label: "Warm", hint: "Veins look greenish · gold jewellery suits you" },
  { key: "cool", label: "Cool", hint: "Veins look blue/purple · silver suits you" },
  { key: "neutral", label: "Neutral", hint: "Both gold and silver look nice" },
];

/** Draw a video/image into a 400×500 canvas with the same "cover" crop the user sees. */
function drawCover(ctx: CanvasRenderingContext2D, src: CanvasImageSource, sw: number, sh: number) {
  const target = 400 / 500;
  let w = sw, h = sh, x = 0, y = 0;
  if (sw / sh > target) {
    w = sh * target;
    x = (sw - w) / 2;
  } else {
    h = sw / target;
    y = (sh - h) / 2;
  }
  ctx.drawImage(src, x, y, w, h, 0, 0, 400, 500);
}

/** Cheeks + chin patches inside the face oval. */
function samplePixels(ctx: CanvasRenderingContext2D) {
  const patches = [
    [FACE.cx - 62, FACE.cy + 5, 30, 34],
    [FACE.cx + 32, FACE.cy + 5, 30, 34],
    [FACE.cx - 15, FACE.cy + 62, 30, 22],
    [FACE.cx - 14, FACE.cy - 20, 28, 18],
  ];
  const out: number[] = [];
  for (const [x, y, w, h] of patches) {
    const d = ctx.getImageData(x, y, w, h).data;
    for (let i = 0; i < d.length; i++) out.push(d[i]);
  }
  return out;
}

export const ShadeMirror: React.FC = () => {
  const cat = useCatalog();
  const saved = useSkin();
  const { addToCart } = useCart();
  const [mode, setMode] = useState<Mode>("idle");
  const [status, setStatus] = useState<Status>({ tone: "idle", text: "Camera off" });
  const [profile, setProfile] = useState<SkinProfile | null>(null);
  const [tryOn, setTryOn] = useState<ProductLite | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [manual, setManual] = useState<{ depth?: Depth; undertone?: Undertone }>({});
  const [added, setAdded] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (saved && !profile) setProfile(saved);
  }, [saved, profile]);

  const hijabs = useMemo(() => (cat?.products || []).filter((p) => !isAddOn(p) && shadeOf(p) && p.inStock !== false), [cat]);
  // opened from a product page: /shade-mirror?shade=<slug> drapes that shade first
  useEffect(() => {
    if (!cat || tryOn) return;
    const slug = new URLSearchParams(window.location.search).get("shade");
    const p = slug ? cat.products.find((x) => x.slug === slug) : null;
    if (p && shadeOf(p)) setTryOn(p);
  }, [cat, tryOn]);
  const picks = useMemo(() => (profile && cat ? bestShades(profile, cat.products, 4) : []), [profile, cat]);
  const drapeColor = (tryOn && shadeOf(tryOn)?.hex) || "#9d6b8f";

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  // never leave the camera running
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && stopCamera();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      stopCamera();
    };
  }, [stopCamera]);

  const openCamera = async () => {
    setPhotoUrl(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus({ tone: "warn", text: "This browser can't open the camera here. Use a photo or pick your tone." });
      return;
    }
    setStatus({ tone: "busy", text: "Asking for camera permission…" });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 1200 } }, audio: false });
      streamRef.current = stream;
      setMode("camera");
      setStatus({ tone: "live", text: "Camera on · stays on your phone" });
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch (e: any) {
      const denied = e?.name === "NotAllowedError" || e?.name === "SecurityError";
      setStatus({ tone: "warn", text: denied ? "Camera permission is off. Allow it in browser settings, or use a photo / pick your tone." : "No camera found. Use a photo or pick your tone." });
    }
  };

  const closeCamera = () => {
    stopCamera();
    setMode("idle");
    setStatus({ tone: "idle", text: "Camera off" });
  };

  const onPhoto = (f?: File | null) => {
    if (!f) return;
    stopCamera();
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    setPhotoUrl(URL.createObjectURL(f));
    setMode("photo");
    setStatus({ tone: "live", text: "Photo loaded · stays on your phone" });
  };

  const finish = (p: SkinProfile) => {
    setProfile(p);
    saveSkin(p);
    const best = cat ? bestShades(p, cat.products, 1)[0] : null;
    if (best) setTryOn(best.product);
    setStatus({ tone: "ok", text: `${UNDERTONE_TEXT[p.undertone].title} · ${DEPTH_TEXT[p.depth]}` });
    setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 250);
  };

  const analyse = async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 500;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    setStatus({ tone: "busy", text: "Reading your skin tone…" });
    const readings = [];
    for (let i = 0; i < (mode === "camera" ? 5 : 1); i++) {
      if (mode === "camera" && videoRef.current?.videoWidth) drawCover(ctx, videoRef.current, videoRef.current.videoWidth, videoRef.current.videoHeight);
      else if (mode === "photo" && imgRef.current?.naturalWidth) drawCover(ctx, imgRef.current, imgRef.current.naturalWidth, imgRef.current.naturalHeight);
      else break;
      readings.push(analyzeSkin(samplePixels(ctx)));
      if (mode === "camera") await new Promise((r) => setTimeout(r, 180));
    }
    const good = readings.filter((r): r is Extract<typeof r, { ok: true }> => r.ok);
    if (good.length < Math.ceil(readings.length / 2) || !good.length) {
      const bad = readings.find((r) => !r.ok) as any;
      setStatus({ tone: "warn", text: REASONS[bad?.reason || "no_face"] });
      return;
    }
    const vote = <T extends string>(xs: T[]) => xs.sort((a, b) => xs.filter((v) => v === b).length - xs.filter((v) => v === a).length)[0];
    finish({ depth: vote(good.map((g) => g.depth)), undertone: vote(good.map((g) => g.undertone)), source: mode === "camera" ? "camera" : "photo", at: new Date().toISOString() });
    if (mode === "camera") closeCamera();
  };

  const saveManual = () => {
    if (!manual.depth || !manual.undertone) return;
    finish({ depth: manual.depth, undertone: manual.undertone, source: "manual", at: new Date().toISOString() });
    setMode("idle");
  };

  const add = (p: ProductLite) => {
    addToCart(p as any, 1, p.weight);
    setAdded(p.slug);
    setTimeout(() => setAdded(null), 1800);
  };

  const dot = { idle: "bg-stone-300", live: "bg-emerald-500 animate-pulse", busy: "bg-amber-400 animate-pulse", ok: "bg-[#b1276f]", warn: "bg-red-500" }[status.tone];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] gap-6 lg:gap-10 items-start">
        {/* ── Mirror ── */}
        <section aria-label="Shade Mirror" className="min-w-0 lg:sticky lg:top-24">
          <div className="relative mx-auto w-full max-w-[420px] aspect-[4/5] rounded-[48%_48%_28px_28px/30%_30%_28px_28px] overflow-hidden bg-gradient-to-b from-[#f7eef6] to-[#efe1f0] border-2 border-[#d8b582]/60 shadow-[0_30px_60px_-30px_rgba(102,58,139,.55)]">
            {mode === "camera" && <video ref={videoRef} playsInline muted className="absolute inset-0 w-full h-full object-cover -scale-x-100" />}
            {mode === "photo" && photoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img ref={imgRef} src={photoUrl} alt="Your photo (stays on this device)" className="absolute inset-0 w-full h-full object-cover" />
            )}
            {(mode === "idle" || mode === "manual") && (
              <div aria-hidden className="absolute inset-0 flex items-center justify-center">
                <div className="w-[46%] h-[47%] -translate-y-[6%] rounded-[50%] bg-gradient-to-b from-[#f3d9c8] to-[#d9a98b] opacity-90" />
              </div>
            )}
            <HijabDrape id="mirror" color={drapeColor} showGuide={mode === "camera" || mode === "photo"} className="absolute inset-0 w-full h-full pointer-events-none" />
            {/* status pill (always visible) */}
            <div role="status" aria-live="polite" className="absolute top-3 left-1/2 -translate-x-1/2 max-w-[90%] flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/90 backdrop-blur text-[11px] sm:text-xs font-semibold text-[#2d1238] shadow">
              <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
              <span className="truncate">{status.text}</span>
            </div>
            {tryOn && (
              <div className="absolute bottom-3 left-3 right-3 flex items-center gap-2 px-3 py-2 rounded-2xl bg-white/92 backdrop-blur shadow">
                <span className="w-5 h-5 rounded-full border border-white shadow shrink-0" style={{ background: drapeColor }} />
                <span className="text-xs font-semibold text-[#2d1238] truncate flex-1">{tryOn.name}</span>
                <span className="text-xs font-bold text-[#663a8b]">₹{tryOn.price}</span>
              </div>
            )}
          </div>

          {/* shade chips: tap to try */}
          {hijabs.length > 0 && (
            <div className="mt-4">
              <p className="text-[11px] font-bold uppercase tracking-[.18em] text-[#8d2560] text-center mb-2">Tap a shade to try it on</p>
              <div className="flex gap-2.5 overflow-x-auto pb-2 px-1 snap-x justify-start sm:justify-center [scrollbar-width:none]">
                {hijabs.map((p) => {
                  const s = shadeOf(p)!;
                  const on = tryOn?.slug === p.slug;
                  return (
                    <button
                      key={p.slug}
                      type="button"
                      onClick={() => setTryOn(p)}
                      aria-label={`Try ${p.name}`}
                      aria-pressed={on}
                      className={`snap-start shrink-0 w-10 h-10 rounded-full border-2 transition-transform ${on ? "border-[#2d1238] scale-110" : "border-white shadow"}`}
                      style={{ background: s.hex }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* actions */}
          <div className="mt-3 space-y-2.5">
            {mode === "camera" || mode === "photo" ? (
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <button onClick={analyse} disabled={status.tone === "busy"} className="min-h-[52px] rounded-full bg-gradient-to-r from-[#663a8b] to-[#b1276f] text-white font-semibold inline-flex items-center justify-center gap-2 shadow-lg disabled:opacity-60">
                  {status.tone === "busy" ? <Loader2 className="w-5 h-5 animate-spin" /> : <Wand2 className="w-5 h-5" />}
                  Find my shades
                </button>
                <button onClick={closeCamera} aria-label="Close camera" className="min-h-[52px] w-[52px] rounded-full border border-stone-300 bg-white text-stone-600 inline-flex items-center justify-center">
                  <X className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <>
                <button onClick={openCamera} className="w-full min-h-[52px] rounded-full bg-gradient-to-r from-[#663a8b] to-[#b1276f] text-white font-semibold inline-flex items-center justify-center gap-2 shadow-lg">
                  <Camera className="w-5 h-5" /> {profile ? "Try again with camera" : "Open my mirror"}
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <label className="min-h-[48px] rounded-full border border-[#d9c2e0] bg-white text-[#663a8b] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer">
                    <ImageUp className="w-4 h-4" /> Use a photo
                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => onPhoto(e.target.files?.[0])} />
                  </label>
                  <button onClick={() => setMode("manual")} className="min-h-[48px] rounded-full border border-[#d9c2e0] bg-white text-[#663a8b] text-sm font-semibold inline-flex items-center justify-center gap-2">
                    <Palette className="w-4 h-4" /> Pick my tone
                  </button>
                </div>
              </>
            )}
            <p className="flex items-start gap-2 text-[11px] sm:text-xs text-[#5b4560] leading-relaxed px-1">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              Private by design: your camera and photo never leave this phone. Nothing is uploaded or saved — only your tone result (e.g. “warm, medium”) is remembered.
            </p>
          </div>
        </section>

        {/* ── Manual picker / results ── */}
        <section ref={resultRef} className="min-w-0 scroll-mt-24">
          {mode === "manual" ? (
            <div className="rounded-3xl bg-white border border-[#efd9ea] p-5 sm:p-6 shadow-sm">
              <h2 className="font-serif text-2xl font-bold text-[#2d1238]">Pick your skin tone</h2>
              <p className="text-sm text-[#5b4560] mt-1">No camera needed. Choose what feels closest.</p>
              <p className="text-xs font-bold uppercase tracking-wider text-[#8d2560] mt-5 mb-2">1 · Skin depth</p>
              <div className="grid grid-cols-3 gap-2">
                {MANUAL_DEPTHS.map((d) => (
                  <button key={d.key} onClick={() => setManual((m) => ({ ...m, depth: d.key }))} aria-pressed={manual.depth === d.key} className={`rounded-2xl border-2 p-2.5 flex flex-col items-center gap-1.5 text-xs font-semibold ${manual.depth === d.key ? "border-[#663a8b] bg-[#f8f0fa]" : "border-stone-200"}`}>
                    <span className="w-9 h-9 rounded-full shadow-inner" style={{ background: d.swatch }} />
                    {d.label}
                  </button>
                ))}
              </div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#8d2560] mt-5 mb-2">2 · Undertone</p>
              <div className="space-y-2">
                {MANUAL_UNDERTONES.map((u) => (
                  <button key={u.key} onClick={() => setManual((m) => ({ ...m, undertone: u.key }))} aria-pressed={manual.undertone === u.key} className={`w-full text-left rounded-2xl border-2 px-4 py-3 ${manual.undertone === u.key ? "border-[#663a8b] bg-[#f8f0fa]" : "border-stone-200"}`}>
                    <b className="text-sm text-[#2d1238]">{u.label}</b>
                    <span className="block text-xs text-[#5b4560]">{u.hint}</span>
                  </button>
                ))}
              </div>
              <button onClick={saveManual} disabled={!manual.depth || !manual.undertone} className="mt-5 w-full min-h-[52px] rounded-full bg-[#663a8b] text-white font-semibold disabled:opacity-50">
                Show my shades
              </button>
            </div>
          ) : profile ? (
            <div>
              <div className="rounded-3xl bg-gradient-to-br from-[#2d1238] to-[#663a8b] text-white p-5 sm:p-6 relative overflow-hidden">
                <p className="text-[11px] font-bold uppercase tracking-[.2em] text-[#e9c98a] flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5" /> Your shade profile</p>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold mt-2">{UNDERTONE_TEXT[profile.undertone].title}</h2>
                <p className="text-sm text-white/85 mt-1">{DEPTH_TEXT[profile.depth]} · {UNDERTONE_TEXT[profile.undertone].line}</p>
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <button onClick={() => setMode("manual")} className="px-3 py-2 rounded-full bg-white/15 hover:bg-white/25 font-semibold">Not quite right? Adjust</button>
                  <button onClick={openCamera} className="px-3 py-2 rounded-full bg-white/15 hover:bg-white/25 font-semibold inline-flex items-center gap-1.5"><RotateCcw className="w-3.5 h-3.5" /> Retake</button>
                </div>
                <p className="text-[11px] text-white/60 mt-3">An estimate from your light and camera. It is saved on this phone, and to your account if you're signed in.</p>
              </div>

              <h3 className="font-serif text-xl font-bold text-[#2d1238] mt-6 mb-3">Shades that light up your face</h3>
              {!cat ? (
                <p className="text-sm text-stone-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading shades…</p>
              ) : picks.length === 0 ? (
                <p className="text-sm text-stone-500">No matching shades in stock right now. <Link href="/shop" className="text-[#663a8b] font-semibold underline">Browse all hijabs</Link></p>
              ) : (
                <ul className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                  {picks.map(({ product: p, shade, reason }, i) => (
                    <li key={p.slug} className="rounded-2xl bg-white border border-[#efd9ea] overflow-hidden flex flex-col">
                      <Link href={`/product/${p.slug}`} className="relative block aspect-square bg-[#fbf3f8]">
                        <Image src={p.image} alt={p.name} fill sizes="(max-width: 640px) 50vw, 220px" className="object-cover" />
                        {i === 0 && <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#b1276f] text-white text-[10px] font-bold">Best match</span>}
                      </Link>
                      <div className="p-3 flex-1 flex flex-col">
                        <p className="text-[13px] font-semibold text-[#2d1238] leading-snug line-clamp-2">{p.name}</p>
                        <p className="text-[11px] text-[#8d2560] mt-1 flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full" style={{ background: shade.hex }} />{reason}</p>
                        <p className="font-bold text-[#663a8b] mt-1.5">₹{p.price}</p>
                        <div className="mt-auto pt-2 grid grid-cols-[auto_1fr] gap-1.5">
                          <button onClick={() => setTryOn(p)} aria-label={`Try ${p.name} in the mirror`} className="min-h-[40px] w-10 rounded-xl border border-[#d9c2e0] text-[#663a8b] inline-flex items-center justify-center"><Palette className="w-4 h-4" /></button>
                          <button onClick={() => add(p)} className="min-h-[40px] rounded-xl bg-[#663a8b] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5">
                            {added === p.slug ? <><Check className="w-4 h-4" /> Added</> : <><ShoppingBag className="w-4 h-4" /> Add</>}
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-6 rounded-2xl border border-dashed border-[#d8b582] bg-[#fffaf2] p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <p className="text-sm text-[#5b4560] flex-1">Want the full look for an occasion? Our Stylist matches fabric, drape and shade in 4 taps.</p>
                <Link href="/stylist" className="min-h-[44px] px-5 rounded-full bg-[#2d1238] text-white text-sm font-semibold inline-flex items-center justify-center">Open Zuhi Stylist</Link>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl bg-white/70 border border-[#efd9ea] p-6 sm:p-8">
              <p className="text-[11px] font-bold uppercase tracking-[.2em] text-[#8d2560]">How it works</p>
              <ol className="mt-4 space-y-4">
                {[
                  ["Open your mirror", "Fit your face inside the oval in good daylight. Tap shades to see them around your face."],
                  ["We read your undertone", "Warm, cool or neutral — right on your phone, in about a second."],
                  ["Get your best shades", "Hijabs that flatter you most, ready to add to your bag."],
                ].map(([t, d], i) => (
                  <li key={t} className="flex gap-3">
                    <span className="w-8 h-8 rounded-full bg-[#663a8b] text-white text-sm font-bold flex items-center justify-center shrink-0">{i + 1}</span>
                    <span>
                      <b className="block text-[#2d1238]">{t}</b>
                      <span className="text-sm text-[#5b4560]">{d}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-6 text-xs text-[#8a7690]">Tip: no camera? Use “Pick my tone” — it works just as well.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
