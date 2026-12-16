"use client";

import React, { useEffect, useRef } from "react";

/**
 * Hero hijab photo (transparent PNG) that re-colours to the chosen shade.
 * Only the fabric is tinted (via /images/hero-hijab-mask.png); the mannequin head stays natural.
 * Folds and highlights are kept by scaling the target colour with each pixel's brightness.
 */
const W = 736;
const H = 946;
const SRC = "/images/hero-hijab.png";
const MASK = "/images/hero-hijab-mask.png";
const REF_LUM = 119.6; // average brightness of the original peach fabric

const hexToRgb = (hex: string): [number, number, number] => {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
};

const load = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = src;
  });

const pixels = (img: HTMLImageElement) => {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(img, 0, 0, W, H);
  return x.getImageData(0, 0, W, H);
};

export const ShadeHijab: React.FC<{ color: string; className?: string; alt?: string }> = ({
  color,
  className = "",
  alt = "Zuhi Hijabs hijab in the selected shade",
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseRef = useRef<ImageData | null>(null);
  const maskRef = useRef<Uint8ClampedArray | null>(null);
  const currentRef = useRef<[number, number, number]>(hexToRgb(color));
  const targetRef = useRef<[number, number, number]>(hexToRgb(color));
  const rafRef = useRef<number>(0);

  const draw = () => {
    const canvas = canvasRef.current;
    const base = baseRef.current;
    const mask = maskRef.current;
    if (!canvas || !base || !mask) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const out = ctx.createImageData(W, H);
    const s = base.data;
    const d = out.data;
    const [tr, tg, tb] = currentRef.current;
    for (let i = 0, p = 0; i < s.length; i += 4, p++) {
      const r = s[i], g = s[i + 1], b = s[i + 2];
      const m = mask[p * 4] / 255;
      if (m > 0) {
        const ratio = (0.299 * r + 0.587 * g + 0.114 * b) / REF_LUM;
        const nr = Math.min(255, tr * ratio);
        const ng = Math.min(255, tg * ratio);
        const nb = Math.min(255, tb * ratio);
        d[i] = r + (nr - r) * m;
        d[i + 1] = g + (ng - g) * m;
        d[i + 2] = b + (nb - b) * m;
      } else {
        d[i] = r; d[i + 1] = g; d[i + 2] = b;
      }
      d[i + 3] = s[i + 3];
    }
    ctx.putImageData(out, 0, 0);
  };

  const animate = () => {
    cancelAnimationFrame(rafRef.current);
    const from = [...currentRef.current] as [number, number, number];
    const to = targetRef.current;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 450);
      const e = t * t * (3 - 2 * t);
      currentRef.current = [0, 1, 2].map((k) => from[k] + (to[k] - from[k]) * e) as [number, number, number];
      draw();
      if (t < 1) rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    let alive = true;
    Promise.all([load(SRC), load(MASK)])
      .then(([a, b]) => {
        if (!alive) return;
        baseRef.current = pixels(a);
        maskRef.current = pixels(b).data;
        currentRef.current = targetRef.current;
        draw();
      })
      .catch(() => {});
    return () => {
      alive = false;
      cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    targetRef.current = hexToRgb(color);
    if (baseRef.current) animate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [color]);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      role="img"
      aria-label={alt}
      className={className}
      style={{ aspectRatio: `${W} / ${H}` }}
    />
  );
};
