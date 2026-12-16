"use client";

import { useEffect } from "react";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import "@/themes/lk-honey/lk-honey.css";
import "./globals.css";
import { BRAND, whatsappLink } from "@/config/brand";
import { LK_THEME_NAME } from "@/theme/tokens";

/**
 * Last-resort boundary for a failure in the root layout or providers (the normal error.tsx cannot catch those).
 * It replaces the whole document, so it carries its own <html>, the theme attribute and plain elements only
 * (no providers, no cart).
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en-IN" data-astryx-theme={LK_THEME_NAME} data-theme="light">
      <body className="flex min-h-screen items-center justify-center bg-cream px-4 py-16 text-ink antialiased">
        <main className="flex w-full max-w-md flex-col items-center gap-4 text-center">
          <h1 className="m-0 font-serif text-3xl font-bold">{BRAND.name}</h1>
          <p className="m-0 text-lg font-semibold">Something went wrong on our side</p>
          <p className="m-0 text-secondary">Please try again. If it keeps happening, message us and we will help.</p>
          {error.digest && <p className="m-0 text-xs text-secondary">Reference: {error.digest}</p>}
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <button
              type="button"
              onClick={() => reset()}
              className="min-h-11 rounded-element bg-ink px-5 text-sm font-semibold text-cream hover:opacity-90"
            >
              Try again
            </button>
            <a
              href={whatsappLink(`Hi ${BRAND.shortName}, I hit an error on your website.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center rounded-element border border-border-control bg-surface px-5 text-sm font-semibold text-ink hover:bg-muted"
            >
              WhatsApp us
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
