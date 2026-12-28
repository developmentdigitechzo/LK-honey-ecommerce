import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { ProductVisual, WhatsAppButton } from "@/components/brand";
import { PageShell } from "@/components/common/PageShell";
import { BRAND } from "@/config/brand";

export const metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <PageShell>
      <section className="mx-auto flex w-full max-w-xl flex-col items-center gap-5 px-4 py-16 text-center md:py-24">
        <span className="w-32 -rotate-12 md:w-40">
          <ProductVisual slug="honey" name="Honey jar" decorative />
        </span>
        <p className="m-0 text-xs font-semibold uppercase tracking-widest text-honey-deep">404</p>
        <h1 className="m-0 font-serif text-4xl font-bold text-ink md:text-5xl">This jar is empty</h1>
        <p className="m-0 max-w-sm text-secondary">The page you are looking for has moved or doesn&apos;t exist.</p>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Button label="Shop honey" variant="primary" href="/shop" as={Link} endContent={<ArrowRight className="size-4" />} />
          <Button label="Go home" variant="secondary" href="/" as={Link} />
        </div>
        <WhatsAppButton variant="ghost" label="Need help? WhatsApp us" message={`Hi ${BRAND.shortName}, I couldn't find a page on your website.`} />
      </section>
    </PageShell>
  );
}
