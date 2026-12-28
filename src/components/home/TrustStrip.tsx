import Link from "next/link";
import { ArrowUpRight, MessageCircle, ShieldCheck, ShoppingBag, Truck } from "lucide-react";
import type { ReactNode } from "react";
import { Section, formatINR } from "@/components/brand";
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
    { href: "/refund-policy", icon: <ShieldCheck />, label: "Returns and refunds", sub: "Read our policy" },
    {
      href: `https://wa.me/${BRAND.contact.whatsapp}?text=${encodeURIComponent(`Hi ${BRAND.shortName}, I need help with an order.`)}`,
      external: true,
      icon: <MessageCircle />,
      label: "WhatsApp support",
      sub: BRAND.contact.phoneDisplay,
    },
    { href: "/shipping-policy", icon: <Truck />, label: d.label, sub: d.sub },
    { href: "/shop", icon: <ShoppingBag />, label: "Easy ordering", sub: "Online or on WhatsApp" },
  ];

  const CardContent = ({ icon, label, sub }: { icon: ReactNode; label: string; sub: string }) => (
    <>
      <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-background-green)] text-[var(--color-text-green)] [&>svg]:size-5">
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm font-semibold text-ink">{label}</span>
        <span className="text-xs text-secondary">{sub}</span>
      </span>
      <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-secondary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    </>
  );

  return (
    <Section tone="cream" space="sm" aria-label="Why order from us">
      <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((t) => (
          <li key={t.label} className="h-full">
            {t.external ? (
              <a
                href={t.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${t.label}: ${t.sub}`}
                className="group flex h-full min-h-[76px] items-center gap-3 rounded-container border border-border bg-surface p-4 shadow-low transition-[transform,box-shadow,border-color] duration-fast hover:-translate-y-0.5 hover:border-honey-deep hover:shadow-med"
              >
                <CardContent icon={t.icon} label={t.label} sub={t.sub} />
              </a>
            ) : (
              <Link
                href={t.href}
                aria-label={`${t.label}: ${t.sub}`}
                className="group flex h-full min-h-[76px] items-center gap-3 rounded-container border border-border bg-surface p-4 shadow-low transition-[transform,box-shadow,border-color] duration-fast hover:-translate-y-0.5 hover:border-honey-deep hover:shadow-med"
              >
                <CardContent icon={t.icon} label={t.label} sub={t.sub} />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}
