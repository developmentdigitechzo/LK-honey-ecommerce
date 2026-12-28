import type { ReactNode } from "react";
import Link from "next/link";
import { PAGE_X, PageIntro, PageShell } from "./PageShell";
import { BRAND } from "@/config/brand";

export interface PolicySection {
  id: string;
  heading: string;
  body: ReactNode;
}

/** Marks a clause the store owner still has to confirm. Visible on purpose so nothing reads as a commitment. */
export function Tbc({ children = "To be confirmed by LK Honey Products" }: { children?: ReactNode }) {
  return <mark className="rounded-inner bg-honey-tint px-1 py-0.5 font-medium text-honey-deep">[{children}]</mark>;
}

/** Shared layout for Shipping / Refund / Privacy / Terms. */
export function PolicyPage({ title, intro, updated, sections }: { title: string; intro: ReactNode; updated: string; sections: PolicySection[] }) {
  const toc = (
    <ol className="m-0 flex list-none flex-col p-0">
      {sections.map((s, i) => (
        <li key={s.id}>
          <a href={`#${s.id}`} className="flex min-h-12 items-center text-base text-secondary no-underline hover:text-ink lg:min-h-9 lg:text-sm">
            {i + 1}. {s.heading}
          </a>
        </li>
      ))}
    </ol>
  );
  return (
    <PageShell>
      <PageIntro title={title} subtitle={intro}>
        <p className="m-0 text-sm text-secondary">Last updated: {updated}</p>
      </PageIntro>
      <div className={`${PAGE_X} grid gap-8 pb-16 lg:grid-cols-12`}>
        <nav aria-label="On this page" className="border-y border-border lg:order-2 lg:col-span-3 lg:col-start-10 lg:border-0">
          <details className="lg:hidden">
            <summary className="flex min-h-12 cursor-pointer items-center text-base font-semibold text-ink">On this page</summary>
            {toc}
          </details>
          <div className="hidden lg:sticky lg:top-28 lg:block">
            <p className="m-0 mb-2 text-sm font-semibold text-ink">On this page</p>
            {toc}
          </div>
        </nav>
        <article className="max-w-2xl lg:order-1 lg:col-span-8">
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="mb-8 scroll-mt-28">
              <h2 className="lk-display-4 mb-3 text-ink">
                {i + 1}. {s.heading}
              </h2>
              <div className="lk-prose">{s.body}</div>
            </section>
          ))}
          <div className="lk-prose border-t border-border pt-6">
            <p>
              Questions about this policy? Email <a href={`mailto:${BRAND.contact.email}`}>{BRAND.contact.email}</a>, call or WhatsApp{" "}
              <a href={`tel:${BRAND.contact.phoneE164}`}>{BRAND.contact.phoneDisplay}</a>, or use our <Link href="/contact">contact page</Link>.
            </p>
          </div>
        </article>
      </div>
    </PageShell>
  );
}
