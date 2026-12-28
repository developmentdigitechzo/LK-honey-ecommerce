import Image from "next/image";
import { Section } from "@/components/brand";
import { HIBISCUS_BENEFIT, HONEY_BENEFITS, HONEY_CAUTION, HONEY_SOURCES } from "@/lib/honey-benefits";

/** General, sourced facts about honey with the cautions beside them. Copy lives in src/lib/honey-benefits.ts. */
export function HoneyBenefits({ hibiscus = false, tone = "white" }: { hibiscus?: boolean; tone?: "white" | "cream" }) {
  const items = hibiscus ? [HIBISCUS_BENEFIT, ...HONEY_BENEFITS] : HONEY_BENEFITS;
  return (
    <Section tone={tone} space="lg" id="benefits" aria-label="Benefits of honey" className="scroll-mt-20">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.5fr] lg:gap-16">
        <div className="flex flex-col gap-5">
          <h2 className="lk-display-2 text-ink">What&apos;s good about honey</h2>
          <div className="relative aspect-[16/9] overflow-hidden rounded-page lg:aspect-[4/3]">
            <Image src="/images/scene/honeycomb.webp" alt="" fill sizes="(max-width: 1023px) 100vw, 40vw" className="object-cover" />
            <span className="absolute bottom-2 left-2 rounded-full bg-surface/85 px-2 py-0.5 text-xs text-secondary">Illustrative image</span>
          </div>
        </div>
        <div>
          <dl className="m-0 grid gap-x-10 gap-y-6 sm:grid-cols-2">
            {items.map((b) => (
              <div key={b.title}>
                <dt className="text-lg font-semibold text-ink">{b.title}</dt>
                <dd className="m-0 mt-1 text-base leading-relaxed text-secondary">{b.text}</dd>
              </div>
            ))}
          </dl>
          <p className="m-0 mt-8 rounded-container bg-[var(--lk-honey-tint)] px-4 py-3 text-[0.9375rem] leading-relaxed text-ink">{HONEY_CAUTION}</p>
          <details className="mt-2 text-[0.9375rem] text-secondary">
            <summary className="flex min-h-12 w-fit cursor-pointer items-center font-medium text-ink underline underline-offset-4">Where this comes from</summary>
            <ul className="m-0 list-none p-0">
              {HONEY_SOURCES.map((s) => (
                <li key={s.href}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-secondary underline underline-offset-4">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </div>
    </Section>
  );
}
