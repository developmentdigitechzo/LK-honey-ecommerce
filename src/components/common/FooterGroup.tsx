"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";

/** Footer link group: collapsed behind a 48px row on phones, always open from `md`. */
export function FooterGroup({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <nav aria-label={title} className="border-t border-ink-soft md:border-t-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-12 w-full items-center justify-between border-0 bg-transparent p-0 text-left text-base font-semibold text-cream md:hidden"
      >
        {title}
        <ChevronDown aria-hidden="true" className={`size-5 transition-transform duration-fast ${open ? "rotate-180" : ""}`} />
      </button>
      <p className="m-0 mb-2 hidden text-base font-semibold text-cream md:block">{title}</p>
      <ul id={id} className={`m-0 list-none flex-col p-0 pb-2 md:flex md:pb-0 ${open ? "flex" : "hidden"}`}>
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="flex min-h-12 items-center text-base text-cream/80 no-underline hover:text-cream md:min-h-9 md:text-sm">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
