import "./bee-delivery.css";

/**
 * A small illustrated scene that mirrors the real order status:
 *  - New / Processing / Packed : the bee hovers by the hive with the parcel being packed
 *  - Shipped                   : the bee flies the parcel from the hive to the doorstep, on a loop
 *  - Delivered                 : the parcel sits at the door, honey-hexagon confetti, a tick
 * Cancelled shows nothing. Purely visual and driven only by `status`: it never claims anything the order
 * data does not say. The caption under it is real text (the SVG is decorative). Reduced motion: a still frame.
 */
export type BeePhase = "pack" | "fly" | "done";

export function beePhase(status: string): BeePhase | null {
  if (status === "Cancelled") return null;
  if (status === "Delivered") return "done";
  if (status === "Shipped") return "fly";
  return "pack";
}

const CAPTION: Record<BeePhase, { title: string; sub: string }> = {
  pack: { title: "Your honey is being packed", sub: "The bee is getting your parcel ready at the hive." },
  fly: { title: "On its way to you", sub: "Your parcel has left us." },
  done: { title: "Delivered. Enjoy your honey!", sub: "Your parcel has reached your door." },
};

/** Placed / Processing / Packed share one scene but say exactly what the order says. */
function captionFor(status: string, phase: BeePhase) {
  if (phase !== "pack") return CAPTION[phase];
  if (status === "Processing") return CAPTION.pack;
  if (status === "Packed") return { title: "Packed and ready to go", sub: "Your parcel is waiting for the courier." };
  return { title: "We have your order", sub: "We will start packing it soon." };
}

function Bee({ withParcel }: { withParcel: boolean }) {
  return (
    <g className="bd-bee-inner">
      {withParcel && (
        <g className="bd-parcel">
          <path d="M-4 7 L-8 24 M4 7 L8 24" stroke="var(--lk-ink, #1c1a17)" strokeWidth="0.8" strokeLinecap="round" fill="none" />
          <rect x="-11" y="24" width="22" height="16" rx="2" fill="#c99a5b" stroke="#8d6a38" strokeWidth="0.8" />
          <rect x="-1.6" y="24" width="3.2" height="16" fill="#fff4e0" />
          <rect x="-11" y="30.4" width="22" height="3.2" fill="#fff4e0" />
        </g>
      )}
      <ellipse className="bd-wing bd-wing-a" cx="-3" cy="-8" rx="9" ry="5" fill="#fff" fillOpacity="0.75" stroke="#d9c7a0" strokeWidth="0.6" />
      <ellipse className="bd-wing bd-wing-b" cx="4" cy="-8" rx="8" ry="4.5" fill="#fff" fillOpacity="0.6" stroke="#d9c7a0" strokeWidth="0.6" />
      <clipPath id="bd-body-clip">
        <ellipse cx="0" cy="0" rx="14" ry="9.5" />
      </clipPath>
      <ellipse cx="0" cy="0" rx="14" ry="9.5" fill="var(--lk-honey, #e0a526)" />
      <g clipPath="url(#bd-body-clip)" fill="#2a1d0a">
        <rect x="-6" y="-10" width="4.2" height="20" />
        <rect x="2" y="-10" width="4.2" height="20" />
      </g>
      <path d="M-14 0 L-19 1.5 L-14 3 Z" fill="#2a1d0a" />
      <circle cx="13" cy="-1" r="6.2" fill="#2a1d0a" />
      <circle cx="15" cy="-2.6" r="1.5" fill="#fff" />
      <path d="M17 -6 q3 -4 6 -3 M15 -7 q1 -5 5 -6" stroke="#2a1d0a" strokeWidth="0.9" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Hex({ x, y, r, d }: { x: number; y: number; r: number; d: number }) {
  const pts = Array.from({ length: 6 }, (_, i) => `${x + r * Math.cos((Math.PI / 3) * i)},${y + r * Math.sin((Math.PI / 3) * i)}`).join(" ");
  return <polygon className="bd-confetti" points={pts} style={{ animationDelay: `${d}s` }} />;
}

export function BeeDeliveryScene({ status }: { status: string }) {
  const phase = beePhase(status);
  if (!phase) return null;
  const cap = captionFor(status, phase);
  return (
    <figure className="lk-bd m-0 flex flex-col items-center gap-2 rounded-container bg-honey-tint px-3 py-4 text-center" data-phase={phase} data-testid="bee-delivery">
      <svg viewBox="0 0 360 130" role="img" aria-label={cap.title} className="h-auto w-full max-w-md" preserveAspectRatio="xMidYMid meet">
        <title>{cap.title}</title>
        {/* sky glow + ground */}
        <ellipse cx="180" cy="124" rx="170" ry="6" fill="var(--lk-champagne, #d8b77a)" fillOpacity="0.35" />
        <path d="M40 112 H320" stroke="var(--lk-honey, #e0a526)" strokeWidth="1.5" strokeDasharray="2 6" strokeLinecap="round" />

        {/* hive */}
        <g transform="translate(34 78)">
          <ellipse cx="0" cy="34" rx="20" ry="3" fill="#000" fillOpacity="0.08" />
          <path d="M-18 34 V6 Q-18 -22 0 -26 Q18 -22 18 6 V34 Z" fill="#e7b94c" stroke="#a97a1a" strokeWidth="1" />
          <path d="M-18 8 H18 M-18 20 H18 M-14 -8 H14" stroke="#a97a1a" strokeWidth="0.9" fill="none" />
          <ellipse cx="0" cy="22" rx="6" ry="8" fill="#2a1d0a" />
        </g>

        {/* house */}
        <g transform="translate(300 0)">
          <rect x="-26" y="70" width="52" height="42" fill="#fff4e0" stroke="#c9a96a" strokeWidth="1" />
          <path d="M-31 70 L0 44 L31 70 Z" fill="#b5651d" stroke="#8a4a14" strokeWidth="1" />
          <rect x="-7" y="88" width="14" height="24" rx="2" fill="#7a4a1f" />
          <circle cx="4" cy="101" r="1.2" fill="#f0d27a" />
          <rect x="-21" y="80" width="9" height="9" fill="#cfe7f3" stroke="#8aa9b8" strokeWidth="0.8" />
        </g>

        {phase === "pack" && (
          <g className="bd-bee bd-bee-pack">
            <Bee withParcel />
          </g>
        )}
        {phase === "fly" && (
          <g className="bd-bee bd-bee-fly">
            <Bee withParcel />
          </g>
        )}
        {phase === "done" && (
          <>
            <g className="bd-bee bd-bee-rest">
              <Bee withParcel={false} />
            </g>
            <g transform="translate(263 112)" className="bd-doorparcel">
              <rect x="-11" y="-16" width="22" height="16" rx="2" fill="#c99a5b" stroke="#8d6a38" strokeWidth="0.8" />
              <rect x="-1.6" y="-16" width="3.2" height="16" fill="#fff4e0" />
              <rect x="-11" y="-9.6" width="22" height="3.2" fill="#fff4e0" />
            </g>
            {/* outer g places it, inner g animates (a CSS transform would override the attribute) */}
            <g transform="translate(338 34)">
              <g className="bd-tick">
                <circle r="11" fill="var(--color-success, #2e7d4f)" />
                <path d="M-5 0 L-1.5 3.5 L5.5 -4" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            </g>
            <g fill="var(--lk-honey, #e0a526)">
              <Hex x={250} y={70} r={4} d={0} />
              <Hex x={272} y={62} r={3} d={0.15} />
              <Hex x={290} y={72} r={4.5} d={0.3} />
              <Hex x={238} y={84} r={3} d={0.45} />
              <Hex x={306} y={60} r={3.5} d={0.6} />
            </g>
          </>
        )}
      </svg>
      <figcaption className="flex flex-col gap-0.5" aria-live="polite">
        <span className="text-base font-semibold text-ink">{cap.title}</span>
        <span className="text-sm text-secondary">{cap.sub}</span>
      </figcaption>
    </figure>
  );
}
