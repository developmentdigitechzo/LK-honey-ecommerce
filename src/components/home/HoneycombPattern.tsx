/**
 * Subtle honeycomb texture (decorative, aria-hidden). Absolutely positioned;
 * give the parent `relative overflow-hidden`. Colour via `className` text colour
 * (strokes use currentColor), e.g. "text-champagne/40".
 */
export function HoneycombPattern({ className = "", size = 28 }: { className?: string; size?: number }) {
  // Deterministic id (same on server and client). Equal props render identical patterns, so duplicates are harmless.
  let hash = size;
  for (const ch of className) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const id = `lk-hex-${hash.toString(36)}`;
  const w = size * Math.sqrt(3);
  const h = size * 3;
  const r = size;
  // Pointy-top hexagon, plus the half-offset neighbour so the tile repeats seamlessly.
  const hex = (cx: number, cy: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 180) * (60 * i - 90);
      return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
    }).join(" ");

  return (
    <svg aria-hidden="true" focusable="false" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}>
      <defs>
        <pattern id={id} width={w} height={h} patternUnits="userSpaceOnUse">
          <polygon points={hex(w / 2, r)} fill="none" stroke="currentColor" strokeWidth="1" />
          <polygon points={hex(0, r * 2.5)} fill="none" stroke="currentColor" strokeWidth="1" />
          <polygon points={hex(w, r * 2.5)} fill="none" stroke="currentColor" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
