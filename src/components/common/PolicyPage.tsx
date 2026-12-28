import type { ReactNode } from "react";
import Link from "next/link";
import { PageIntro, PageShell } from "./PageShell";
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
  return (
    <PageShell>
      <PageIntro eyebrow="Policies" title={title} subtitle={intro}>
        <p className="m-0 text-sm text-secondary">Last updated: {updated}</p>
      </PageIntro>
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-10 sm:px-6 md:py-14 lg:grid-cols-12 lg:px-8">
        <nav aria-label="On this page" className="lg:col-span-3">
          <div className="flex flex-col gap-2 lg:sticky lg:top-28">
            <p className="m-0 text-xs font-semibold uppercase tracking-widest text-secondary">On this page</p>
            <ol className="m-0 flex list-none flex-col gap-1 p-0">
              {sections.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="block rounded-element py-1 text-sm text-secondary hover:text-ink">
                    {i + 1}. {s.heading}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </nav>
        <article className="lk-prose lg:col-span-8">
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="scroll-mt-28">
              <h2>
                {i + 1}. {s.heading}
              </h2>
              {s.body}
            </section>
          ))}
          <hr />
          <p>
            Questions about this policy? Email <a href={`mailto:${BRAND.contact.email}`}>{BRAND.contact.email}</a>, call or WhatsApp{" "}
            <a href={`tel:${BRAND.contact.phoneE164}`}>{BRAND.contact.phoneDisplay}</a>, or use our <Link href="/contact">contact page</Link>.
          </p>
        </article>
      </div>
    </PageShell>
  );
}
