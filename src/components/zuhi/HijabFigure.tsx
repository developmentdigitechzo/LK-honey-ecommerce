import React from "react";

/**
 * Faceless hijab illustration drawn from the Zuhi logo motif.
 * Fabric colour is a plain fill (so it can animate between shades via CSS),
 * with a translucent light/shadow overlay on top for depth.
 */
export type FabricPattern = "none" | "dots" | "floral" | "shimmer";

interface HijabFigureProps {
  color: string; // shawl / hijab colour (hood + tail)
  bodyColor?: string; // optional fixed colour for the dress/abaya; when set, only the shawl uses `color`
  pattern?: FabricPattern;
  id: string; // unique per page instance (SVG defs ids)
  className?: string;
  accent?: string;
  showFlower?: boolean;
}

const HOOD = "M400 172 C542 172 602 282 598 402 C594 505 548 580 488 622 L312 622 C252 580 206 505 202 402 C198 282 258 172 400 172 Z";
const BODY = "M84 1000 C96 826 190 700 304 616 L496 616 C610 700 704 826 716 1000 Z";
const TAIL = "M296 606 C388 700 544 700 664 636 C652 782 520 872 350 852 C312 800 290 712 296 606 Z";

export const Flower: React.FC<{ x: number; y: number; s?: number; petal?: string; center?: string; className?: string }> = ({
  x, y, s = 1, petal = "#f0e86c", center = "#b1276f", className,
}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <g className={className}>
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <ellipse key={a} cx="0" cy="-11" rx="7" ry="10" fill={petal} transform={`rotate(${a})`} />
      ))}
      <circle r="6.5" fill={center} />
    </g>
  </g>
);

export const HijabFigure: React.FC<HijabFigureProps> = ({
  color, bodyColor, pattern = "none", id, className = "", accent = "#b1276f", showFlower = true,
}) => {
  const p = (s: string) => `${id}-${s}`;
  const patternFill = pattern !== "none" ? `url(#${p("pt")})` : undefined;
  return (
    <svg viewBox="0 0 800 1000" className={className} role="img" aria-label="Hijab style illustration">
      <defs>
        <linearGradient id={p("light")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".28" />
          <stop offset=".5" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity=".22" />
        </linearGradient>
        <linearGradient id={p("shade")} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".15" />
          <stop offset="1" stopColor="#000000" stopOpacity=".35" />
        </linearGradient>
        <radialGradient id={p("skin")} cx="45%" cy="40%" r="70%">
          <stop offset="0" stopColor="#fbeee8" />
          <stop offset="1" stopColor="#ecd3cb" />
        </radialGradient>
        {pattern === "dots" && (
          <pattern id={p("pt")} width="34" height="34" patternUnits="userSpaceOnUse">
            <circle cx="8" cy="8" r="3" fill="#fff" opacity=".45" />
            <circle cx="25" cy="25" r="2" fill="#fff" opacity=".3" />
          </pattern>
        )}
        {pattern === "floral" && (
          <pattern id={p("pt")} width="70" height="70" patternUnits="userSpaceOnUse">
            <Flower x={18} y={18} s={0.5} petal="#ffffff" center="#f0e86c" />
            <Flower x={52} y={52} s={0.36} petal="#ffffff" center="#f0e86c" />
          </pattern>
        )}
        {pattern === "shimmer" && (
          <pattern id={p("pt")} width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M30 6 L33 27 L54 30 L33 33 L30 54 L27 33 L6 30 L27 27Z" fill="#fff" opacity=".4" />
          </pattern>
        )}
      </defs>

      <path d={BODY} fill={bodyColor ?? color} className="zuhi-fabric" />
      <path d={BODY} fill={`url(#${p("shade")})`} />
      {patternFill && !bodyColor && <path d={BODY} fill={patternFill} opacity=".6" />}

      <path d={HOOD} fill={color} className="zuhi-fabric" />
      <path d={HOOD} fill={`url(#${p("light")})`} />
      {patternFill && <path d={HOOD} fill={patternFill} opacity=".6" />}

      <ellipse cx="400" cy="402" rx="102" ry="130" fill={`url(#${p("skin")})`} />
      <path d="M294 410 C294 300 338 262 400 260 C462 262 506 300 506 410" fill="none" stroke="#000" strokeOpacity=".16" strokeWidth="9" strokeLinecap="round" />

      <path d={TAIL} fill={color} className="zuhi-fabric" />
      <path d={TAIL} fill={`url(#${p("light")})`} />
      {patternFill && <path d={TAIL} fill={patternFill} opacity=".6" />}

      <g fill="none" stroke="#000" strokeOpacity=".14" strokeWidth="5" strokeLinecap="round">
        <path d="M330 700 C390 760 500 760 600 700" />
        <path d="M350 770 C420 815 520 800 610 750" />
        <path d="M230 820 C250 900 260 950 255 1000" />
        <path d="M560 860 C585 920 600 960 605 1000" />
        <path d="M212 380 C205 470 230 560 290 620" />
        <path d="M588 380 C595 470 570 560 510 620" />
      </g>
      <path d="M300 650 C380 735 530 728 640 662" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="4" />
      {showFlower && <Flower x={250} y={500} s={1.25} petal="#f0e86c" center={accent} className="zuhi-bloom" />}
    </svg>
  );
};
