import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ProductVisual, Reveal, Section, SectionHeading } from "@/components/brand";

/**
 * "Choose your honey": a tasting-card guide. Copy is deliberately neutral:
 * a colour cue and everyday culinary pairings only (no health, purity or origin claims).
 */
const GUIDE = [
  {
    slug: "eucalyptus-honey",
    name: "Eucalyptus Honey",
    colour: "Light gold",
    swatch: "bg-honey-200",
    mood: "For every day",
    pairs: ["Morning tea", "Toast", "Curd & fruit"],
  },
  {
    slug: "wild-forest-honey",
    name: "Wild Forest Honey",
    colour: "Deep amber",
    swatch: "bg-honey-700",
    mood: "Bold and rich",
    pairs: ["Pancakes & dosa", "Porridge", "Roasted nuts"],
  },
  {
    slug: "kashmir-saffron-honey",
    name: "Kashmir Saffron Honey",
    colour: "Golden, with saffron",
    swatch: "bg-honey-400",
    mood: "For special moments",
    pairs: ["Warm milk", "Payasam & desserts", "Gifting"],
  },
] as const;

export function FlavourGuide({ available }: { available: Set<string> }) {
  return (
    <Section tone="honey" space="lg" aria-label="Choose your honey">
      <SectionHeading eyebrow="Choose your honey" title="Find your jar" align="center" subtitle="Three characters, one for every table." />
      <ol className="m-0 grid list-none gap-4 p-0 md:grid-cols-3 md:gap-6">
        {GUIDE.map((g, i) => {
          const live = available.has(g.slug);
          const body = (
            <>
              <span className="flex items-start justify-between gap-3">
                <span className="flex flex-col gap-1">
                  <span className="text-xs font-semibold uppercase tracking-widest text-honey-deep">{`0${i + 1} · ${g.mood}`}</span>
                  <span className="font-serif text-2xl font-bold leading-tight text-ink">{g.name}</span>
                </span>
                <ProductVisual slug={g.slug} name={g.name} size={64} decorative className="shrink-0 transition-transform duration-medium ease-standard group-hover:-rotate-6" />
              </span>
              <span className="flex items-center gap-2 text-sm text-secondary">
                <span aria-hidden="true" className={`size-4 rounded-full ring-2 ring-surface ${g.swatch}`} />
                <span>
                  <span className="sr-only">Colour: </span>
                  {g.colour}
                </span>
              </span>
              <span className="flex flex-col gap-2 border-t border-border pt-4">
                <span className="text-xs font-semibold uppercase tracking-widest text-secondary">Pairs with</span>
                <span className="flex flex-wrap gap-1.5">
                  {g.pairs.map((p) => (
                    <span key={p} className="rounded-full bg-honey-tint px-2.5 py-1 text-xs font-medium text-ink">
                      {p}
                    </span>
                  ))}
                </span>
              </span>
              {live && (
                <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-honey-deep">
                  View honey <ArrowUpRight aria-hidden="true" className="size-4 transition-transform duration-fast group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </span>
              )}
            </>
          );
          const cls =
            "group flex h-full flex-col gap-4 rounded-container border border-border bg-surface p-5 shadow-low transition-[box-shadow,transform] duration-medium ease-standard sm:p-6";
          return (
            <li key={g.slug}>
              <Reveal delay={i * 80} className="h-full">
                {live ? (
                  <Link href={`/product/${g.slug}`} className={`${cls} hover:-translate-y-1 hover:shadow-med`}>
                    {body}
                  </Link>
                ) : (
                  <div className={cls}>{body}</div>
                )}
              </Reveal>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}
