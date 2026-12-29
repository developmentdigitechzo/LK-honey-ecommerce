import type { ReactNode } from "react";
import { Header } from "@/components/home/Header";
import { Footer } from "@/components/home/Footer";

/** One left edge for every content page: matches the header and footer. */
export const PAGE_X = "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";

/** Standard storefront page frame: header, main landmark, footer. */
export function PageShell({
  children,
  className = "",
  headerOverlay = false,
  headerOverlayTone = "dark",
}: {
  children: ReactNode;
  className?: string;
  headerOverlay?: boolean;
  headerOverlayTone?: "dark" | "light";
}) {
  return (
    <div className={`flex min-h-screen flex-col bg-cream ${className}`}>
      <Header overlay={headerOverlay} overlayTone={headerOverlayTone} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}

/** Page title block: one H1 and one line, on the page colour. */
export function PageIntro({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children?: ReactNode }) {
  return (
    <div className={`${PAGE_X} flex flex-col gap-4 pb-8 pt-8 md:pb-10 md:pt-16`}>
      <h1 className="lk-display-1 max-w-3xl text-ink">{title}</h1>
      {subtitle && <p className="m-0 max-w-xl text-lg text-secondary">{subtitle}</p>}
      {children}
    </div>
  );
}
