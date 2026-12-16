"use client";

import React from "react";

/**
 * A soft hijab drape drawn around an open face oval (viewBox 400 × 500).
 * Used over the live camera / photo in the Shade Mirror and as the idle illustration.
 * The face opening sits at (200, 220) with radii 92 × 118 — the analyser samples inside it.
 */
export const FACE = { cx: 200, cy: 220, rx: 92, ry: 118 };

export const HijabDrape: React.FC<{ color: string; className?: string; showGuide?: boolean; id?: string }> = ({ color, className = "", showGuide = false, id = "drape" }) => (
  <svg viewBox="0 0 400 500" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <defs>
      <mask id={`${id}-hole`}>
        <rect width="400" height="500" fill="white" />
        <ellipse cx={FACE.cx} cy={FACE.cy} rx={FACE.rx} ry={FACE.ry} fill="black" />
      </mask>
      <linearGradient id={`${id}-light`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fff" stopOpacity=".28" />
        <stop offset="45%" stopColor="#fff" stopOpacity="0" />
        <stop offset="100%" stopColor="#000" stopOpacity=".28" />
      </linearGradient>
      <radialGradient id={`${id}-shade`} cx="50%" cy="44%" r="60%">
        <stop offset="55%" stopColor="#000" stopOpacity="0" />
        <stop offset="100%" stopColor="#000" stopOpacity=".22" />
      </radialGradient>
      <filter id={`${id}-soft`} x="-10%" y="-10%" width="120%" height="120%">
        <feGaussianBlur stdDeviation="3" />
      </filter>
    </defs>
    <g mask={`url(#${id}-hole)`}>
      {/* main drape: crown → around the face → over the shoulders */}
      <path
        d="M200 34 C 304 34 352 118 350 226 C 348 300 330 344 392 412 L 400 500 L 0 500 L 8 412 C 70 344 52 300 50 226 C 48 118 96 34 200 34 Z"
        fill={color}
        style={{ transition: "fill .45s ease" }}
      />
      <path d="M200 34 C 304 34 352 118 350 226 C 348 300 330 344 392 412 L 400 500 L 0 500 L 8 412 C 70 344 52 300 50 226 C 48 118 96 34 200 34 Z" fill={`url(#${id}-light)`} />
      <path d="M200 34 C 304 34 352 118 350 226 C 348 300 330 344 392 412 L 400 500 L 0 500 L 8 412 C 70 344 52 300 50 226 C 48 118 96 34 200 34 Z" fill={`url(#${id}-shade)`} />
      {/* folds */}
      <g fill="none" stroke="#000" strokeOpacity=".16" strokeWidth="3" strokeLinecap="round">
        <path d="M120 360 C 150 400 140 450 130 498" />
        <path d="M285 360 C 260 410 272 455 284 498" />
        <path d="M168 352 C 190 392 196 440 194 498" />
        <path d="M70 300 C 92 330 96 360 84 400" />
        <path d="M332 300 C 312 330 306 360 318 402" />
      </g>
      <g fill="none" stroke="#fff" strokeOpacity=".16" strokeWidth="2.5" strokeLinecap="round">
        <path d="M150 372 C 174 410 172 450 166 498" />
        <path d="M250 372 C 230 412 236 452 242 498" />
      </g>
      {/* under-scarf band hugging the face, and a soft inner shadow */}
      <ellipse cx={FACE.cx} cy={FACE.cy} rx={FACE.rx + 9} ry={FACE.ry + 9} fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="12" />
      <ellipse cx={FACE.cx} cy={FACE.cy} rx={FACE.rx + 2} ry={FACE.ry + 2} fill="none" stroke="#000" strokeOpacity=".22" strokeWidth="7" filter={`url(#${id}-soft)`} />
    </g>
    {/* pearl pin at the temple */}
    <circle cx="112" cy="196" r="5.5" fill="#f7f1e6" stroke="#d8b582" strokeWidth="1.5" />
    {showGuide && (
      <ellipse cx={FACE.cx} cy={FACE.cy} rx={FACE.rx - 4} ry={FACE.ry - 4} fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="2.5" strokeDasharray="7 9" className="zuhi-guide" />
    )}
  </svg>
);
