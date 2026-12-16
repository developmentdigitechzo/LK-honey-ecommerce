/**
 * Illustrated LK product placeholder (SVG), shown wherever a real product photo
 * is missing. It is a drawing, not a photo of the actual LK jar: keep alt text
 * generic ("Illustration of …").
 *
 * Tinted per product slug:
 *  - eucalyptus-honey      pale gold honey + eucalyptus leaves
 *  - wild-forest-honey     deep amber honey + forest silhouette on the label
 *  - kashmir-saffron-honey golden honey + saffron threads
 *  - honey-mixed-nuts      a bowl of nuts glazed with honey
 *  - anything else         classic honey jar
 *
 * Server-safe (no hooks, no gradient ids, so any number can sit on one page).
 * Colours come from Tailwind classes backed by the lk-honey palette.
 *
 * @example <ProductVisual slug={p.slug} name={p.name} size={240} />
 */
export interface ProductVisualProps {
  slug: string;
  name: string;
  className?: string;
  /** Rendered width in px (height follows the 5:6 artwork ratio). Omit to fill the container width. */
  size?: number;
  /** Decorative mode (alt-less, aria-hidden), e.g. when a caption already names the product. */
  decorative?: boolean;
}

type Kind = "eucalyptus" | "forest" | "saffron" | "nuts" | "classic";

function kindOf(slug: string): Kind {
  const s = slug.toLowerCase();
  if (s.includes("nut")) return "nuts";
  if (s.includes("eucalyptus")) return "eucalyptus";
  if (s.includes("forest") || s.includes("wild")) return "forest";
  if (s.includes("saffron") || s.includes("kesar")) return "saffron";
  return "classic";
}

/** Honey body fills: [main, lower/darker, top shine]. */
const HONEY: Record<Exclude<Kind, "nuts">, [string, string, string]> = {
  eucalyptus: ["fill-honey-200", "fill-honey-300", "fill-honey-100"],
  forest: ["fill-honey-600", "fill-honey-800", "fill-honey-400"],
  saffron: ["fill-honey-400", "fill-honey-500", "fill-honey-200"],
  classic: ["fill-honey-300", "fill-honey-500", "fill-honey-100"],
};

function shortLabel(name: string): string {
  const words = name.replace(/\bhoney\b/gi, "").trim().split(/\s+/).filter(Boolean);
  return (words[0] || "Honey").slice(0, 12);
}

function Jar({ kind, name }: { kind: Exclude<Kind, "nuts">; name: string }) {
  const [main, low, shine] = HONEY[kind];
  const label = shortLabel(name);
  return (
    <>
      {/* ground shadow */}
      <ellipse cx="100" cy="212" rx="62" ry="7" className="fill-ink/10" />

      {/* eucalyptus leaves behind the jar */}
      {kind === "eucalyptus" && (
        <g className="fill-leaf-600">
          <path d="M150 150c18-18 30-40 30-66-20 10-34 30-36 56z" opacity="0.9" />
          <path d="M156 176c22-6 36-20 40-40-18 2-34 16-42 34z" opacity="0.75" />
          <path d="M44 166c-16-12-26-30-26-50 16 8 26 24 30 44z" opacity="0.7" />
          <path d="M147 152c6-24 14-44 28-62" className="fill-none stroke-leaf-700" strokeWidth="1.6" />
        </g>
      )}

      {/* glass body */}
      <rect x="38" y="58" width="124" height="148" rx="26" className="fill-surface stroke-champagne-500" strokeWidth="2.5" />
      {/* honey inside */}
      <path d="M44 92c18 6 36 6 56 0s38-6 56 0v86a22 22 0 0 1-22 22H66a22 22 0 0 1-22-22z" className={main} />
      <path d="M44 156c20 6 38 6 56 0s38-6 56 0v22a22 22 0 0 1-22 22H66a22 22 0 0 1-22-22z" className={low} opacity="0.8" />
      {/* honey surface */}
      <path d="M44 92c18 6 36 6 56 0s38-6 56 0" className={`fill-none ${kind === "forest" ? "stroke-honey-400" : "stroke-honey-500"}`} strokeWidth="2" />

      {/* saffron threads suspended in honey */}
      {kind === "saffron" && (
        <g className="fill-none stroke-rosegold-800" strokeWidth="2.2" strokeLinecap="round">
          <path d="M62 112c4 6 2 12 6 16" />
          <path d="M138 118c-3 7 1 11-3 18" />
          <path d="M70 176c5 3 7 8 12 9" />
          <path d="M128 168c3 5 8 6 9 12" />
          <path d="M100 104c-2 5 1 9-1 13" />
        </g>
      )}

      {/* label */}
      <rect x="58" y="118" width="84" height="52" rx="8" className="fill-cream stroke-champagne-500" strokeWidth="1.2" />
      {kind === "forest" && (
        <path d="M66 162l8-12 6 8 8-14 8 12 6-8 8 12 8-10 8 12z" className="fill-leaf-700" opacity="0.85" />
      )}
      <text
        x="100"
        y={kind === "forest" ? 141 : 146}
        textAnchor="middle"
        className="fill-ink font-serif"
        fontSize="13"
        fontWeight="700"
      >
        {label}
      </text>
      <text x="100" y={kind === "forest" ? 154 : 159} textAnchor="middle" className="fill-honey-700 font-sans" fontSize="7" letterSpacing="2">
        HONEY
      </text>

      {/* glass shine */}
      <rect x="48" y="70" width="8" height="118" rx="4" className="fill-surface" opacity="0.55" />
      <rect x="144" y="100" width="4" height="70" rx="2" className={shine} opacity="0.7" />

      {/* lid */}
      <rect x="44" y="34" width="112" height="28" rx="8" className="fill-ink" />
      <rect x="44" y="52" width="112" height="6" className="fill-champagne-600" opacity="0.9" />
      <g className="stroke-ink-soft" strokeWidth="2">
        {[60, 76, 92, 108, 124, 140].map((x) => (
          <path key={x} d={`M${x} 38v10`} />
        ))}
      </g>
    </>
  );
}

function NutsBowl() {
  const nuts = [
    { x: 62, y: 118, r: -20, c: "fill-honey-700" },
    { x: 80, y: 108, r: 15, c: "fill-champagne-700" },
    { x: 100, y: 102, r: -5, c: "fill-honey-600" },
    { x: 120, y: 108, r: 30, c: "fill-rosegold-700" },
    { x: 138, y: 118, r: -10, c: "fill-champagne-700" },
    { x: 72, y: 128, r: 40, c: "fill-champagne-600" },
    { x: 92, y: 122, r: -35, c: "fill-rosegold-600" },
    { x: 112, y: 122, r: 10, c: "fill-honey-700" },
    { x: 130, y: 130, r: -25, c: "fill-champagne-600" },
    { x: 100, y: 88, r: 60, c: "fill-rosegold-700" },
  ];
  return (
    <>
      <ellipse cx="100" cy="206" rx="70" ry="8" className="fill-ink/10" />
      {/* nuts heap */}
      {nuts.map((n, i) => (
        <ellipse key={i} cx={n.x} cy={n.y} rx="13" ry="8" transform={`rotate(${n.r} ${n.x} ${n.y})`} className={n.c} />
      ))}
      {/* honey glaze */}
      <path d="M58 122c14-10 26-4 40-10s32 0 46 10c-6 6-18 6-24 2s-14 6-22 4-14-6-24-2-12 0-16-4z" className="fill-honey-300" opacity="0.75" />
      {/* bowl */}
      <path d="M28 130h144c0 40-32 70-72 70s-72-30-72-70z" className="fill-ink" />
      <path d="M28 130h144" className="stroke-champagne-500" strokeWidth="4" strokeLinecap="round" />
      <path d="M44 146c10 22 30 38 56 40" className="fill-none stroke-champagne-600" strokeWidth="2" opacity="0.6" strokeLinecap="round" />
      {/* drip from rim */}
      <path d="M150 132c0 8 4 12 4 18a4 4 0 0 1-8 0c0-6 4-10 4-18z" className="fill-honey" />
    </>
  );
}

export function ProductVisual({ slug, name, className = "", size, decorative = false }: ProductVisualProps) {
  const kind = kindOf(slug);
  const a11y = decorative
    ? ({ "aria-hidden": true, focusable: "false" } as const)
    : ({ role: "img", "aria-label": `Illustration of ${name}` } as const);

  return (
    <svg
      viewBox="0 0 200 240"
      width={size}
      height={size ? Math.round((size * 240) / 200) : undefined}
      className={`block h-auto ${size ? "" : "w-full"} ${className}`}
      {...a11y}
    >
      <g transform="translate(0 8)">{kind === "nuts" ? <NutsBowl /> : <Jar kind={kind} name={name} />}</g>
    </svg>
  );
}
