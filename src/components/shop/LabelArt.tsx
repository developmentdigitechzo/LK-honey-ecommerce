/* eslint-disable @next/next/no-img-element */
import "./label-art.css";
import { BRAND } from "@/config/brand";

const DIR = "/images/label";
/** Products whose final label LK has sent. Anything else shows nothing. */
const SIDES: Record<string, string[]> = {
  "eucalyptus-honey": ["eucalyptus", "eucalyptus"],
  "wild-forest-honey": [],
  "kashmir-saffron-honey": ["saffron-l", "saffron-r"],
  "honey-mixed-nuts": ["nuts-drip"],
};

/** The round lid sticker of this product, as on LK's label. Decorative: the product name is always beside it. */
export function LabelSeal({ slug, className = "" }: { slug: string; className?: string }) {
  if (!Object.hasOwn(SIDES, slug)) return null;
  return <img src={`${DIR}/seal-${slug}.webp`} alt="" width={240} height={240} loading="lazy" decoding="async" className={`lk-seal ${className}`} />;
}

/** A slim band with this product's label artwork and LK's tagline. */
export function LabelBand({ slug }: { slug: string }) {
  if (!Object.hasOwn(SIDES, slug)) return null;
  return (
    <div className="lk-label-band" data-label={slug} data-testid="label-band">
      {SIDES[slug].map((f, i) => (
        <img key={i} src={`${DIR}/${f}.webp`} alt="" loading="lazy" decoding="async" />
      ))}
      {slug === "honey-mixed-nuts" ? (
        <LabelSeal slug={slug} />
      ) : (
        <span className="lk-label-ribbon" role="img" aria-label={BRAND.labelTagline}>
          <i />
        </span>
      )}
    </div>
  );
}
