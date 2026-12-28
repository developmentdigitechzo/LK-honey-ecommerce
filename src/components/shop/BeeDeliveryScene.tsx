import "./bee-delivery.css";
import { Check } from "lucide-react";

/**
 * A small photo scene that mirrors the real order status:
 *  - Placed / Processing / Packed : a tied parcel, with the bee hovering beside it
 *  - Shipped                      : the bee carries the parcel across, on a loop
 *  - Delivered                    : the parcel, open, with a tick
 * Cancelled shows nothing. Driven only by `status`: it never claims anything the order data does not say.
 * Reduced motion: a still frame.
 */
export type BeePhase = "pack" | "fly" | "done";

export function beePhase(status: string): BeePhase | null {
  if (status === "Cancelled") return null;
  if (status === "Delivered") return "done";
  if (status === "Shipped") return "fly";
  return "pack";
}

const CAPTION: Record<BeePhase, { title: string; sub: string }> = {
  pack: { title: "Your honey is being packed", sub: "We are getting your parcel ready." },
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

const DIR = "/images/delivery";

export function BeeDeliveryScene({ status }: { status: string }) {
  const phase = beePhase(status);
  if (!phase) return null;
  const cap = captionFor(status, phase);
  return (
    <figure className="lk-bd m-0 flex flex-col items-center gap-2 rounded-container bg-honey-tint px-3 py-4 text-center" data-phase={phase} data-testid="bee-delivery">
      {/* Decorative: the caption and the status steps below say the same in words. */}
      <div className="bd-stage" aria-hidden="true">
        {/* eslint-disable @next/next/no-img-element */}
        {phase === "pack" && <img src={`${DIR}/parcel-closed.webp`} alt="" width={360} height={333} className="bd-parcel" />}
        {phase === "done" && <img src={`${DIR}/parcel-open.webp`} alt="" width={432} height={480} className="bd-open" />}
        {phase !== "done" && (
          <span className="bd-bee">
            <img src={`${DIR}/bee-parcel.webp`} alt="" width={399} height={420} />
          </span>
        )}
        {/* eslint-enable @next/next/no-img-element */}
        {phase === "done" && (
          <span className="bd-tick">
            <Check strokeWidth={3} />
          </span>
        )}
        {phase === "done" && <span className="absolute bottom-0 right-0 text-xs text-secondary">Illustrative image</span>}
      </div>
      <figcaption className="flex flex-col gap-0.5" aria-live="polite">
        <span className="text-base font-semibold text-ink">{cap.title}</span>
        <span className="text-sm text-secondary">{cap.sub}</span>
      </figcaption>
    </figure>
  );
}
