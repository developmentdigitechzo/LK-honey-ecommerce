import type { ReactNode } from "react";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";
import { HoneycombPattern } from "@/components/home/HoneycombPattern";

/** Standard storefront page frame: header, main landmark, footer. */
export function PageShell({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`flex min-h-screen flex-col bg-cream ${className}`}>
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}

/** Compact page title band (eyebrow, serif title, one line), with a faint honeycomb texture. */
export function PageIntro({ eyebrow, title, subtitle, children, className = "" }: { eyebrow?: string; title: string; subtitle?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <section className={`relative overflow-hidden border-b border-border bg-honey-tint ${className}`}>
      <HoneycombPattern className="text-champagne/30 [mask-image:linear-gradient(to_left,black,transparent_70%)]" />
      <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-10 sm:px-6 md:py-14 lg:px-8">
        {eyebrow && <span className="lk-eyebrow text-honey-deep">{eyebrow}</span>}
        <h1 className="lk-display-2 max-w-3xl text-ink">{title}</h1>
        {subtitle && <p className="m-0 max-w-2xl text-lg text-secondary">{subtitle}</p>}
        {children}
      </div>
    </section>
  );
}
