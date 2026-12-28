"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { WhatsAppButton } from "@/components/brand";
import { BRAND } from "@/config/brand";

/** Route-level error boundary (keeps the root layout, so the cart and theme still work). */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="main" className="flex flex-1 items-center justify-center bg-cream px-4 py-20">
      <section className="flex w-full max-w-md flex-col items-center gap-4 text-center">
        <span aria-hidden="true" className="inline-flex size-14 items-center justify-center rounded-full bg-honey-tint text-honey-deep">
          <RotateCcw className="size-6" />
        </span>
        <h1 className="m-0 font-serif text-3xl font-bold text-ink">Something went wrong</h1>
        <p className="m-0 text-secondary">Please try again. If it keeps happening, message us and we&apos;ll help.</p>
        {error.digest && <p className="m-0 text-xs text-secondary">Reference: {error.digest}</p>}
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Button label="Try again" variant="primary" onClick={() => reset()} />
          <Button label="Go home" variant="secondary" href="/" as={Link} />
        </div>
        <WhatsAppButton variant="ghost" label="WhatsApp us" message={`Hi ${BRAND.shortName}, I hit an error on your website.`} />
      </section>
    </main>
  );
}
