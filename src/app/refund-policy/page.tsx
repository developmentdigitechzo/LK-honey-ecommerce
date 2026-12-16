import type { Metadata } from "next";
import { PolicyPage, Tbc } from "@/components/common/PolicyPage";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: "Returns & Refunds",
  description: `Returns, replacements and refunds at ${BRAND.name}.`,
  alternates: { canonical: "/refund-policy" },
};

export default function RefundPolicyPage() {
  return (
    <PolicyPage
      title="Returns & Refunds"
      updated="December 2026"
      intro="Food products need care. Here is how we handle returns and refunds."
      sections={[
        {
          id: "eligibility",
          heading: "What can be returned",
          body: (
            <>
              <p>
                For hygiene and food-safety reasons, opened food products cannot be returned. We accept requests for items that arrive damaged, leaking,
                or different from what you ordered.
              </p>
              <p>
                Return window: <Tbc />.
              </p>
            </>
          ),
        },
        {
          id: "how",
          heading: "How to raise a request",
          body: (
            <ol>
              <li>
                Contact us on WhatsApp at {BRAND.contact.phoneDisplay} or email {BRAND.contact.email} with your order number.
              </li>
              <li>Share clear photos of the parcel, the outer box and the product.</li>
              <li>We review the request and reply with the next step (replacement, refund or pickup).</li>
            </ol>
          ),
        },
        {
          id: "refunds",
          heading: "Refunds",
          body: (
            <p>
              Approved refunds go back to the original payment method through Razorpay. Refund processing time: <Tbc />. Your bank or card issuer may take
              additional time to show the credit.
            </p>
          ),
        },
        {
          id: "cancellations",
          heading: "Cancellations",
          body: (
            <p>
              You can ask to cancel an order before it is dispatched. Once dispatched, it cannot be cancelled. Cancellation terms: <Tbc />.
            </p>
          ),
        },
        {
          id: "nonreturnable",
          heading: "Not covered",
          body: (
            <ul>
              <li>Opened or partly used products.</li>
              <li>Natural variation in colour, thickness or crystallisation of honey, which can happen over time and with temperature.</li>
              <li>Requests raised after the return window.</li>
            </ul>
          ),
        },
      ]}
    />
  );
}
