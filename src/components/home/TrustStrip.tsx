import Link from "next/link";
import { MessageCircle, ShieldCheck, ShoppingBag, Truck } from "lucide-react";
import { formatINR } from "@/components/brand";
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

  const cls = "flex h-full min-h-16 items-center gap-3 py-3 text-ink no-underline hover:text-honey-deep [&>svg]:size-6 [&>svg]:shrink-0 [&>svg]:text-[var(--lk-leaf)]";
  return (
    <section aria-label="Ordering help" className="w-full border-b border-border bg-surface">
      <ul className="mx-auto my-0 grid w-full max-w-7xl list-none grid-cols-2 gap-x-4 px-4 py-2 sm:px-6 lg:grid-cols-4 lg:gap-x-8 lg:px-8 lg:py-4">
        {items.map((t) => {
          const body = (
            <>
              {t.icon}
              <span className="flex min-w-0 flex-col">
                <span className="text-[0.9375rem] font-semibold leading-tight">{t.label}</span>
                <span className="text-sm leading-snug text-secondary">{t.sub}</span>
              </span>
            </>
          );
          return (
            <li key={t.label}>
              {t.external ? (
                <a href={t.href} target="_blank" rel="noopener noreferrer" className={cls}>
                  {body}
                </a>
              ) : (
                <Link href={t.href} className={cls}>
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
