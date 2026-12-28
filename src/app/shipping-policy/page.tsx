import type { Metadata } from "next";
import { PolicyPage, Tbc } from "@/components/common/PolicyPage";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: "Shipping Policy",
  description: `How ${BRAND.name} processes and delivers orders.`,
  alternates: { canonical: "/shipping-policy" },
};

export default function ShippingPolicyPage() {
  return (
    <PolicyPage
      title="Shipping Policy"
      updated="December 2026"
      intro={`How we pack and deliver your ${BRAND.shortName} order.`}
      sections={[
        {
          id: "areas",
          heading: "Where we deliver",
          body: (
            <p>
              We ship from {BRAND.contact.city}, {BRAND.contact.state}. Delivery areas: <Tbc />. If we cannot deliver to your PIN code, we will tell you before
              dispatch and refund any amount paid.
            </p>
          ),
        },
        {
          id: "processing",
          heading: "Order processing",
          body: (
            <p>
              Orders are processed after payment is confirmed. Processing time: <Tbc />. Orders placed on Sundays or public holidays are processed on the
              next working day.
            </p>
          ),
        },
        {
          id: "time",
          heading: "Delivery time",
          body: (
            <p>
              Estimated delivery time after dispatch: <Tbc />. Delivery times are estimates from our courier partner and can vary because of location,
              weather or other events outside our control.
            </p>
          ),
        },
        {
          id: "charges",
          heading: "Delivery charges",
          body: (
            <p>
              Delivery charges: <Tbc />. Any delivery charge that applies is shown at checkout before you pay. If charges are still being finalised for your
              area, we will confirm them with you on WhatsApp before dispatch.
            </p>
          ),
        },
        {
          id: "tracking",
          heading: "Tracking your order",
          body: (
            <p>
              Once your order is dispatched we share the tracking details by email or WhatsApp. You can also check your order status on our{" "}
              <a href="/track-order">Track order</a> page.
            </p>
          ),
        },
        {
          id: "cod",
          heading: "Cash on delivery",
          body: (
            <p>
              Cash on delivery availability: <Tbc />. Where it is not offered, orders are paid online through Razorpay.
            </p>
          ),
        },
        {
          id: "damage",
          heading: "Damaged or missing items",
          body: (
            <p>
              Honey is packed in glass or food-grade containers. If your parcel arrives damaged or an item is missing, please share photos of the parcel and
              the product within <Tbc>time window to be confirmed by LK Honey Products</Tbc> of delivery so we can help. See our{" "}
              <a href="/refund-policy">Returns & Refunds policy</a>.
            </p>
          ),
        },
      ]}
    />
  );
}
