import type { ReactNode } from "react";

export interface TrustBadgeProps {
  /**
   * An icon ELEMENT, e.g. `<Truck />` from lucide-react (an element, not the component,
   * so TrustBadge works from Server Components). It is sized for you.
   */
  icon: ReactNode;
  /** 1–3 words, e.g. "Secure payment". Only claims the client has confirmed. */
  label: string;
  /** Optional second line, e.g. "Razorpay · UPI · Cards". */
  sublabel?: string;
  /** "chip" = compact pill (rails, PDP); "tile" = stacked icon over text (trust bands). */
  layout?: "chip" | "tile";
  /** Surface it sits on. "ink" for dark bands. */
  tone?: "light" | "ink";
  className?: string;
}

/**
 * Icon + short label trust marker. Keep claims factual: never certifications,
 * ratings or health claims that are not confirmed in src/config/brand.ts / the brief.
 *
 * @example <TrustBadge icon={<Truck />} label="Ships across India" />
 */
export function TrustBadge({ icon, label, sublabel, layout = "chip", tone = "light", className = "" }: TrustBadgeProps) {
  const ink = tone === "ink";
  const iconWrap = ink ? "bg-ink-soft text-honey" : "bg-honey-tint text-honey-deep";
  const text = ink ? "text-cream" : "text-ink";
  const sub = ink ? "text-champagne" : "text-secondary";

  if (layout === "tile") {
    return (
      <div className={`flex flex-col items-center gap-2 text-center ${className}`}>
        <span aria-hidden="true" className={`inline-flex size-12 items-center justify-center rounded-full [&>svg]:size-6 ${iconWrap}`}>
          {icon}
        </span>
        <span className={`text-sm font-semibold ${text}`}>{label}</span>
        {sublabel && <span className={`text-xs ${sub}`}>{sublabel}</span>}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3 ${
        ink ? "border-ink-soft bg-ink" : "border-border bg-surface"
      } ${className}`}
    >
      <span aria-hidden="true" className={`inline-flex size-7 items-center justify-center rounded-full [&>svg]:size-4 ${iconWrap}`}>
        {icon}
      </span>
      <span className="flex flex-col leading-tight">
        <span className={`text-sm font-medium ${text}`}>{label}</span>
        {sublabel && <span className={`text-xs ${sub}`}>{sublabel}</span>}
      </span>
    </div>
  );
}
