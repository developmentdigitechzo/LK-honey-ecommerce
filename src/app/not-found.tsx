import Link from "next/link";
import { Button } from "@astryxdesign/core/Button";
import { WhatsAppButton } from "@/components/brand";
import { PAGE_X, PageIntro, PageShell } from "@/components/common/PageShell";
import { BRAND } from "@/config/brand";

export const metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <PageShell>
      <PageIntro title="This jar is empty" subtitle="The page you are looking for has moved or doesn't exist." />
      <div className={`${PAGE_X} flex flex-col gap-3 pb-20 sm:flex-row`}>
        <Button label="Shop honey" variant="honey" size="lg" className="min-h-12" href="/shop" as={Link} />
        <Button label="Go home" variant="secondary" size="lg" className="min-h-12" href="/" as={Link} />
        <WhatsAppButton variant="ghost" size="lg" className="min-h-12" label="Need help? WhatsApp us" message={`Hi ${BRAND.shortName}, I couldn't find a page on your website.`} />
      </div>
    </PageShell>
  );
}
