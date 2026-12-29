import Image from "next/image";
import Link from "next/link";
import { Heading } from "@astryxdesign/core/Heading";
import { Breadcrumbs, BreadcrumbItem } from "@astryxdesign/core/Breadcrumbs";

export function ShopHero({
  eyebrow,
  title,
  description,
  categoryName,
}: {
  eyebrow: string;
  title: string;
  description: string;
  categoryName?: string;
}) {
  return (
    <section className="relative isolate min-h-[250px] overflow-hidden bg-cream sm:min-h-[280px]">
      <Image src="/images/hero/bg-mobile.webp" alt="" fill sizes="100vw" className="-z-20 object-cover object-[62%_center] md:hidden" />
      <Image src="/images/hero/bg-desktop.webp" alt="" fill sizes="100vw" className="-z-20 hidden object-cover object-center md:block" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-cream/90 via-cream/65 to-cream/10" />
      <div className="mx-auto flex min-h-[250px] w-full max-w-7xl items-center px-4 py-8 sm:min-h-[280px] sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <div className="mb-5 inline-flex max-w-full overflow-x-auto whitespace-nowrap rounded-full border border-leaf-700/20 bg-cream/85 px-3 py-1.5 shadow-low backdrop-blur-sm">
            <Breadcrumbs variant="supporting">
              <BreadcrumbItem href="/" as={Link}>Home</BreadcrumbItem>
              {categoryName ? (
                <>
                  <BreadcrumbItem href="/shop" as={Link}>Shop</BreadcrumbItem>
                  <BreadcrumbItem isCurrent>{categoryName}</BreadcrumbItem>
                </>
              ) : (
                <BreadcrumbItem isCurrent>Shop</BreadcrumbItem>
              )}
            </Breadcrumbs>
          </div>
          <p className="mb-2 text-sm font-semibold uppercase tracking-[0.18em] text-honey-deep">{eyebrow}</p>
          <Heading level={1} className="m-0 lk-display-1 text-leaf-950">{title}</Heading>
          <p className="mb-0 mt-2 max-w-xl text-base leading-relaxed text-ink sm:text-lg">{description}</p>
        </div>
      </div>
    </section>
  );
}
