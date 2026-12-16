"use client";

import React, { useEffect, useRef, useState } from "react";

/**
 * Story portrait with a gentle "breeze" on the flowing hijab only.
 *
 * How it works:
 *  - The photo is drawn once as a normal <img> (sharp, never filtered).
 *  - An SVG copy of the same photo sits exactly on top, masked to the flying part of the
 *    hijab (right side). Only that copy runs a slow displacement ripple, so the fabric
 *    sways while the face, hands, strap and bag stay perfectly still.
 *  - The animation pauses whenever the section is off-screen, and never runs for
 *    "reduce motion" users.
 *
 * Coordinates below are in the photo's own pixels (1536 × 1024).
 */
const SRC_1X = "/images/zuhi/story/story-model.webp";
const SRC_2X = "/images/zuhi/story/story-model@2x.webp"; // 3072 px, for large / retina screens
const W = 1536;
const H = 1024;

export const StoryWindPhoto: React.FC<{ alt: string; imageSrc?: string }> = ({ alt, imageSrc }) => {
  const isCustom = Boolean(imageSrc && imageSrc !== SRC_1X);
  const svgRef = useRef<SVGSVGElement>(null);
  // Photo and breeze layer must use the SAME file, or the fabric would look sharper/softer than the rest.
  const [src, setSrc] = useState(SRC_1X);
  useEffect(() => {
    if (isCustom) return;
    const el = svgRef.current?.parentElement;
    if (!el) return;
    // object-cover: the photo is drawn at max(box width, box height × 1.5) CSS px wide
    const drawnWidth = Math.max(el.clientWidth, el.clientHeight * (W / H));
    const need = drawnWidth * (window.devicePixelRatio || 1);
    if (need > W * 1.05) setSrc(SRC_2X);
  }, [isCustom]);

  useEffect(() => {
    if (isCustom) return;
    const svg = svgRef.current;
    if (!svg) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const stop = () => {
      svg.pauseAnimations();
      svg.setCurrentTime(0);
    };
    if (reduce.matches) {
      stop();
      svg.style.display = "none";
      return;
    }
    svg.pauseAnimations();
    const io = new IntersectionObserver(
      ([entry]) => (entry.isIntersecting ? svg.unpauseAnimations() : svg.pauseAnimations()),
      { rootMargin: "100px" }
    );
    io.observe(svg);
    return () => io.disconnect();
  }, [isCustom]);

  if (isCustom) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={imageSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 w-full h-full object-cover object-center"
      />
    );
  }

  const spline = "0.45 0 0.55 1;0.45 0 0.55 1;0.45 0 0.55 1;0.45 0 0.55 1";

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        width={W}
        height={H}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 w-full h-full object-cover object-center"
      />
      <svg
        ref={svgRef}
        aria-hidden
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <defs>
          {/* soft mask over the flying fabric; strength ramps up towards the free edge */}
          <linearGradient id="zsWindRamp" gradientUnits="userSpaceOnUse" x1="930" y1="0" x2="1180" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#fff" stopOpacity="1" />
          </linearGradient>
          <filter id="zsWindFeather" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="34" />
          </filter>
          <mask id="zsWindMask" maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
            <polygon
              points="935,420 1000,350 1160,320 1536,250 1536,1024 1360,1024 1050,1024 1000,840 965,580"
              fill="url(#zsWindRamp)"
              filter="url(#zsWindFeather)"
            />
          </mask>

          {/* the breeze: a slow, drifting ripple that gusts a little stronger now and then */}
          <filter id="zsWind" filterUnits="userSpaceOnUse" x="880" y="200" width="656" height="824" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.0045 0.013" numOctaves="2" seed="7" x="700" y="120" width="1000" height="1000" result="noise" />
            <feOffset in="noise" result="drift">
              <animate attributeName="dx" dur="9s" repeatCount="indefinite" values="0;70;25;90;0" keyTimes="0;0.3;0.55;0.8;1" calcMode="spline" keySplines={spline} />
              <animate attributeName="dy" dur="9s" repeatCount="indefinite" values="0;-16;6;-12;0" keyTimes="0;0.3;0.55;0.8;1" calcMode="spline" keySplines={spline} />
            </feOffset>
            <feDisplacementMap in="SourceGraphic" in2="drift" xChannelSelector="R" yChannelSelector="G" scale="14">
              <animate attributeName="scale" dur="9s" repeatCount="indefinite" values="12;24;14;26;12" keyTimes="0;0.3;0.55;0.8;1" calcMode="spline" keySplines={spline} />
            </feDisplacementMap>
          </filter>
        </defs>

        <g mask="url(#zsWindMask)">
          <image href={src} x="0" y="0" width={W} height={H} filter="url(#zsWind)" preserveAspectRatio="none" />
        </g>
      </svg>
    </>
  );
};
