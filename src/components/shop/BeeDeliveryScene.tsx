import "./bee-delivery.css";

/**
 * A small illustrated scene that mirrors the real order status:
 *  - New / Processing / Packed : the bee hovers by the hive with the parcel being packed
 *  - Shipped                   : the bee flies the parcel from the hive to the doorstep, on a loop
 *  - Delivered                 : the parcel sits at the door, a few leaves lift once, a tick on the door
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

const INK = "var(--lk-ink)";
const HONEY = "var(--lk-honey)";
const HONEY_DEEP = "var(--lk-honey-deep)";
const KRAFT = "var(--lk-champagne)";
const KRAFT_EDGE = "var(--lk-rosegold-deep)";
const PAPER = "var(--color-background-surface)";
const LEAF = "var(--lk-leaf)";

/** A tied kraft parcel, 24 x 18, with its top edge at y=0. */
function Parcel() {
  return (
    <g>
      <rect x="-12" y="0" width="24" height="18" rx="3" fill={KRAFT} stroke={KRAFT_EDGE} strokeWidth="1" />
      <path d="M0 0 V18 M-12 8 H12" stroke={HONEY_DEEP} strokeWidth="1.4" fill="none" />
      <path d="M0 0 q-6 -6 -7 -1 q1 3 7 1 q6 2 7 -1 q-1 -5 -7 1" stroke={HONEY_DEEP} strokeWidth="1" fill="none" strokeLinejoin="round" />
    </g>
  );
}

function Bee({ withParcel }: { withParcel: boolean }) {
  return (
    <g className="bd-bee-inner">
    <g transform="scale(1.2)">
      {withParcel && (
        <g className="bd-parcel">
          <path d="M-4 7 L-9 24 M4 7 L9 24" stroke={INK} strokeWidth="0.8" strokeLinecap="round" fill="none" />
          <g transform="translate(0 24)">
            <Parcel />
          </g>
        </g>
      )}
      <ellipse className="bd-wing bd-wing-a" cx="-3" cy="-10" rx="6" ry="9" fill={PAPER} fillOpacity="0.9" stroke={KRAFT_EDGE} strokeWidth="0.7" />
      <ellipse className="bd-wing bd-wing-b" cx="5" cy="-9" rx="5" ry="8" fill={PAPER} fillOpacity="0.8" stroke={KRAFT_EDGE} strokeWidth="0.7" />
      <ellipse cx="0" cy="0" rx="13" ry="9" fill={HONEY} />
      <path d="M-5 -8.3 Q-8 0 -5 8.3 M2 -9 Q-1 0 2 9" stroke={INK} strokeWidth="3.4" fill="none" />
      <path d="M-13 -1 L-18 1 L-13 2.5 Z" fill={INK} />
      <circle cx="12" cy="-1" r="6" fill={INK} />
      <circle cx="14" cy="-2.5" r="1.4" fill={PAPER} />
      <path d="M15 -6 q2 -5 6 -5 M12 -7 q0 -5 3 -7" stroke={INK} strokeWidth="0.9" fill="none" strokeLinecap="round" />
    </g>
    </g>
  );
}

/** A small leaf, pointing up and to the right from its stalk. */
const LEAF_PATH = "M0 0 C1 -6 6 -9 11 -9 C10 -3 6 1 0 0 Z";

function Leaf({ x, y, d }: { x: number; y: number; d: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path className="bd-confetti" d={LEAF_PATH} fill={LEAF} style={{ animationDelay: `${d}s` }} />
    </g>
  );
}

export function BeeDeliveryScene({ status }: { status: string }) {
  const phase = beePhase(status);
  if (!phase) return null;
  const cap = captionFor(status, phase);
  return (
    <figure className="lk-bd m-0 flex flex-col items-center gap-2 rounded-container bg-honey-tint px-3 py-4 text-center" data-phase={phase} data-testid="bee-delivery">
      <svg viewBox="10 26 344 102" role="img" aria-label={cap.title} className="h-auto w-full max-w-md" preserveAspectRatio="xMidYMid meet">
        <title>{cap.title}</title>
        {/* ground and the path from the hive to the door */}
        <path d="M6 120 Q90 108 180 114 T354 112 V126 H6 Z" fill="var(--lk-leaf-tint)" />
        <path d="M66 110 Q170 118 262 112" stroke={KRAFT_EDGE} strokeWidth="1.2" strokeDasharray="1 7" strokeLinecap="round" fill="none" />

        {/* wooden bee box on its stand */}
        <g transform="translate(38 0)" strokeLinejoin="round">
          <path d="M-15 104 V113 M15 104 V113" stroke={HONEY_DEEP} strokeWidth="3" strokeLinecap="round" />
          <rect x="-20" y="86" width="40" height="18" rx="2" fill={KRAFT} stroke={KRAFT_EDGE} strokeWidth="1" />
          <rect x="-20" y="68" width="40" height="18" rx="2" fill={KRAFT} stroke={KRAFT_EDGE} strokeWidth="1" />
          <path d="M-25 68 L-18 57 H18 L25 68 Z" fill="var(--lk-ink-soft)" />
          <path d="M-8 77 H8" stroke={HONEY_DEEP} strokeWidth="2" strokeLinecap="round" />
          <rect x="-11" y="96" width="22" height="3" rx="1.5" fill={INK} />
        </g>
        {/* sprigs */}
        <g fill={LEAF}>
          <path d={LEAF_PATH} transform="translate(64 112)" />
          <path d={LEAF_PATH} transform="translate(63 112) scale(-0.8 0.8)" />
          <path d={LEAF_PATH} transform="translate(345 112) scale(0.9)" />
          <path d={LEAF_PATH} transform="translate(344 112) scale(-1.1 1.1)" />
        </g>

        {/* the house */}
        <g strokeLinejoin="round">
          <rect x="262" y="66" width="62" height="47" fill={PAPER} stroke={KRAFT_EDGE} strokeWidth="1" />
          <path d="M254 68 L293 40 L332 68 Z" fill="var(--lk-ink-soft)" stroke="var(--lk-ink-soft)" strokeWidth="3" />
          <path d="M269 113 V86 Q269 74 280 74 Q291 74 291 86 V113 Z" fill={HONEY_DEEP} />
          <circle cx="286" cy="96" r="1.6" fill={KRAFT} />
          <rect x="299" y="80" width="17" height="15" rx="2" fill="var(--lk-leaf-tint)" stroke={KRAFT_EDGE} strokeWidth="1" />
          <path d="M307.5 80 V95 M299 87.5 H316" stroke={KRAFT_EDGE} strokeWidth="1" />
          <path d="M263 113 H297" stroke={KRAFT_EDGE} strokeWidth="3" strokeLinecap="round" />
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
            <g transform="translate(303 94)" className="bd-doorparcel">
              <Parcel />
            </g>
            <Leaf x={232} y={66} d={0.1} />
            <Leaf x={250} y={50} d={0.35} />
            <Leaf x={336} y={60} d={0.55} />
            {/* drawn last, so nothing covers the tick on the door. Outer g places it, inner g animates. */}
            <g transform="translate(280 77)">
              <g className="bd-tick">
                <circle r="12" fill="var(--color-success)" stroke={PAPER} strokeWidth="2" />
                <path d="M-5.5 0 L-1.5 4 L6 -4" stroke={PAPER} strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </g>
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
