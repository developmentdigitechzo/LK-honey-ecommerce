import type { Metadata } from "next";
import { PolicyPage, Tbc } from "@/components/common/PolicyPage";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: `Terms for using the ${BRAND.name} website and placing orders.`,
  alternates: { canonical: "/terms-and-conditions" },
};

export default function TermsPage() {
  return (
    <PolicyPage
      title="Terms & Conditions"
      updated="December 2026"
      intro={`The terms for using this website and buying from ${BRAND.name}.`}
      sections={[
        {
          id: "about",
          heading: "About us",
          body: (
            <p>
              This website is run by {BRAND.name}, {BRAND.contact.locality}, {BRAND.contact.city}, {BRAND.contact.state}, India. Registered business details
              (legal name, GSTIN, FSSAI licence): <Tbc />.
            </p>
          ),
        },
        {
          id: "products",
          heading: "Products and descriptions",
          body: (
            <p>
              We try to describe and show products accurately. Illustrations on this site are for representation only. Honey is a natural product: its
              colour, thickness and crystallisation can vary between batches and over time.
            </p>
          ),
        },
        {
          id: "prices",
          heading: "Prices and payment",
          body: (
            <>
              <p>
                Prices are in Indian Rupees (₹). Whether prices include GST: <Tbc />. Delivery charges, if any, are shown at checkout.
              </p>
              <p>
                Online payments are processed securely by Razorpay. Some products may be enquiry-only (for example, while a price is being finalised);
                those can be ordered on WhatsApp once available.
              </p>
            </>
          ),
        },
        {
          id: "orders",
          heading: "Orders",
          body: (
            <p>
              An order is confirmed once payment is successful and you receive a confirmation. We may cancel an order and refund it in full if a product
              is unavailable, a price was shown in error, or we cannot deliver to your address.
            </p>
          ),
        },
        {
          id: "delivery",
          heading: "Delivery, returns and refunds",
          body: (
            <p>
              See our <a href="/shipping-policy">Shipping Policy</a> and <a href="/refund-policy">Returns & Refunds</a> policy.
            </p>
          ),
        },
        {
          id: "use",
          heading: "Using this website",
          body: (
            <p>
              Please don&apos;t misuse the site, attempt to access accounts that are not yours, or copy our content, logo or images without permission.
            </p>
          ),
        },
        {
          id: "liability",
          heading: "Liability",
          body: (
            <p>
              To the extent allowed by law, our liability for any order is limited to the amount you paid for it. Please check product labels for
              ingredients and allergens (for example, nuts) before use.
            </p>
          ),
        },
        {
          id: "law",
          heading: "Governing law",
          body: (
            <p>
              These terms are governed by the laws of India. Jurisdiction: <Tbc />.
            </p>
          ),
        },
      ]}
    />
  );
}
