"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { safeHref } from "@/lib/safe-url";

type Msg = { id: string; text: string; link?: string };

/**
 * Announcement bar driven by Admin → Popups & Bar (/api/announcements).
 * Renders nothing until the admin publishes at least one message: no default
 * claims are invented here. One message = static line; several = slow marquee
 * (pauses on hover, stops under reduced motion).
 */
export function AnnouncementTicker() {
  const [msgs, setMsgs] = useState<Msg[]>([]);

  useEffect(() => {
    let alive = true;
    fetch("/api/announcements")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d?.success && d.enabled && Array.isArray(d.messages)) setMsgs(d.messages.filter((m: Msg) => m?.text));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (msgs.length === 0) return null;

  const item = (raw: Msg, key: string) => {
    const m = { ...raw, link: safeHref(raw.link) };
    return (
    <span key={key} className="inline-flex shrink-0 items-center">
      {m.link ? (
        <Link href={m.link} className="whitespace-nowrap text-xs font-medium tracking-wide text-cream underline-offset-4 hover:underline">
          {m.text}
        </Link>
      ) : (
        <span className="whitespace-nowrap text-xs font-medium tracking-wide text-cream">{m.text}</span>
      )}
      <span aria-hidden="true" className="mx-5 inline-block size-1.5 rotate-45 rounded-inner bg-honey" />
    </span>
    );
  };

  return (
    <div role="region" aria-label="Announcements" className="relative z-50 w-full overflow-hidden bg-ink py-2">
      {msgs.length === 1 ? (
        <p className="m-0 px-4 text-center text-xs font-medium tracking-wide text-cream">
          {safeHref(msgs[0].link) ? (
            <Link href={safeHref(msgs[0].link)} className="underline-offset-4 hover:underline">
              {msgs[0].text}
            </Link>
          ) : (
            msgs[0].text
          )}
        </p>
      ) : (
        <div className="marquee-track flex w-max items-center">
          {msgs.map((m, i) => item(m, `a${i}`))}
          <span aria-hidden="true" inert className="inline-flex items-center">
            {msgs.map((m, i) => item(m, `b${i}`))}
          </span>
        </div>
      )}
    </div>
  );
}
