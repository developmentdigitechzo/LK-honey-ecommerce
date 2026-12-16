import { MessageCircle, ShieldCheck, ShoppingBag, Truck } from "lucide-react";
import { Section, TrustBadge, formatINR } from "@/components/brand";
import { BRAND } from "@/config/brand";

export interface DeliveryInfo {
  shippingMode?: string;
  freeShippingAbove?: number;
  deliveryEstimate?: string;
  serviceableStates?: string[];
}

/** Delivery line built only from Admin → Settings. Pending/unknown → "Delivery details at checkout". */
export function deliveryCopy(s: DeliveryInfo | null): { label: string; sub: string } {
  const mode = s?.shippingMode || "pending";
  if (!s || mode === "pending") return { label: "Delivery", sub: "Details at checkout" };
  const where = s.serviceableStates && s.serviceableStates.length > 0 ? "Selected states" : "Across India";
  const est = (s.deliveryEstimate || "").trim();
  if (mode === "free") return { label: "Free delivery", sub: est || where };
  if (s.freeShippingAbove && s.freeShippingAbove > 0) return { label: `Free above ${formatINR(s.freeShippingAbove)}`, sub: est || where };
  return { label: `Delivery: ${where.toLowerCase()}`, sub: est || "Charges shown at checkout" };
}

export function TrustStrip({ settings }: { settings: DeliveryInfo | null }) {
  const d = deliveryCopy(settings);
  const items = [
    { icon: <ShieldCheck />, label: "Secure payments", sub: "Razorpay · UPI · Cards" },
    { icon: <MessageCircle />, label: "WhatsApp support", sub: BRAND.contact.phoneDisplay },
    { icon: <Truck />, label: d.label, sub: d.sub },
    { icon: <ShoppingBag />, label: "Easy ordering", sub: "Online or on WhatsApp" },
  ];
  return (
    <Section tone="cream" space="sm" aria-label="Why order from us">
      <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-8 p-0 md:grid-cols-4">
        {items.map((t) => (
          <li key={t.label}>
            <TrustBadge layout="tile" icon={t.icon} label={t.label} sublabel={t.sub} />
          </li>
        ))}
      </ul>
    </Section>
  );
}
