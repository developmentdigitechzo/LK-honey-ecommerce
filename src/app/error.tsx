"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@astryxdesign/core/Button";
import { WhatsAppButton } from "@/components/brand";
import { BRAND } from "@/config/brand";

/** Route-level error boundary (keeps the root layout, so the cart and theme still work). */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="main" className="flex-1 bg-cream">
      <section className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="lk-display-1 text-ink">Something went wrong</h1>
        <p className="m-0 max-w-xl text-lg text-secondary">Please try again. If it keeps happening, message us and we&apos;ll help.</p>
        {error.digest && <p className="m-0 text-sm text-secondary">Reference: {error.digest}</p>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button label="Try again" variant="honey" size="lg" className="min-h-12" onClick={() => reset()} />
          <Button label="Go home" variant="secondary" size="lg" className="min-h-12" href="/" as={Link} />
          <WhatsAppButton variant="ghost" size="lg" className="min-h-12" label="WhatsApp us" message={`Hi ${BRAND.shortName}, I hit an error on your website.`} />
        </div>
      </section>
    </main>
  );
}
