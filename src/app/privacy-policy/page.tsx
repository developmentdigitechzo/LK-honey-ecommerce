import type { Metadata } from "next";
import { PolicyPage, Tbc } from "@/components/common/PolicyPage";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How ${BRAND.name} collects, uses and protects your personal information.`,
  alternates: { canonical: "/privacy-policy" },
};

export default function PrivacyPolicyPage() {
  return (
    <PolicyPage
      title="Privacy Policy"
      updated="December 2026"
      intro={`How ${BRAND.name} collects, uses and protects your information.`}
      sections={[
        {
          id: "collect",
          heading: "Information we collect",
          body: (
            <ul>
              <li>Details you give us: name, phone number, email, delivery address and messages you send us.</li>
              <li>Order details: products, amounts and order status.</li>
              <li>Payment status from Razorpay. We do not see or store your full card, UPI or bank details; Razorpay processes payments.</li>
              <li>Basic technical data such as browser type and pages visited, used to keep the site working and improve it.</li>
            </ul>
          ),
        },
        {
          id: "use",
          heading: "How we use it",
          body: (
            <ul>
              <li>To process, deliver and support your orders.</li>
              <li>To reply to your questions by phone, email or WhatsApp.</li>
              <li>To send order updates, and offers only if you have opted in. You can opt out at any time.</li>
              <li>To prevent fraud and meet legal and tax obligations.</li>
            </ul>
          ),
        },
        {
          id: "sharing",
          heading: "Who we share it with",
          body: (
            <p>
              We share only what is needed with service providers who help us run the store: Razorpay (payments), our courier partner (delivery),
              email and WhatsApp messaging providers, and hosting. We do not sell your personal information.
            </p>
          ),
        },
        {
          id: "cookies",
          heading: "Cookies and similar technology",
          body: (
            <p>
              We use cookies and local storage to keep you signed in and remember your cart and wishlist. If analytics or advertising tools (such as
              the Meta Pixel) are enabled, they may set their own cookies. Analytics and advertising tools in use: <Tbc />.
            </p>
          ),
        },
        {
          id: "retention",
          heading: "How long we keep it",
          body: (
            <p>
              We keep order records for as long as required by law and for accounting. Other data is kept only as long as it is needed for the purposes
              above. Retention period: <Tbc />.
            </p>
          ),
        },
        {
          id: "rights",
          heading: "Your choices",
          body: (
            <p>
              You can ask us to access, correct or delete your personal information, or stop marketing messages, by contacting us. Reply STOP to any
              WhatsApp marketing message to opt out.
            </p>
          ),
        },
        {
          id: "security",
          heading: "Security",
          body: (
            <p>
              We use reasonable safeguards, including encrypted connections (HTTPS), to protect your information. No method of transmission or storage is
              completely secure.
            </p>
          ),
        },
        {
          id: "changes",
          heading: "Changes to this policy",
          body: <p>We may update this policy. The date at the top shows when it last changed.</p>,
        },
      ]}
    />
  );
}
