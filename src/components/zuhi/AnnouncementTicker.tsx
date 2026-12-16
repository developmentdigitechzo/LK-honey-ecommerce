"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

/**
 * Clean & Elegant Infinite Marquee Announcement Bar
 * Features:
 * - Pure rotating flower (✿) separator in an infinite continuous loop
 * - Store Timings: 11:00 AM – 10:00 PM
 * - No COD (Prepaid Online Only)
 * - Minimum Order Value ₹400
 * - Free Shipping on 10+ Hijabs
 * - Pause on hover
 */
type Msg = { id: string; text: string; link?: string };

const DEFAULT_MESSAGES: Msg[] = [
  { id: "m1", text: "Store Timings: 11:00 AM – 10:00 PM", link: "/contact" },
  { id: "m2", text: "No Cash On Delivery • Online / Prepaid Orders Only" },
  { id: "m3", text: "Minimum Order Value ₹400", link: "/shop" },
  { id: "m4", text: "Free Shipping on 10+ Hijabs", link: "/shop" },
  { id: "m5", text: "Zuhi Hijabs • 100% Premium Hijab Boutique" },
];

export const AnnouncementTicker: React.FC = () => {
  const [msgs, setMsgs] = useState<Msg[]>(DEFAULT_MESSAGES);

  useEffect(() => {
    let alive = true;
    fetch("/api/announcements")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive || !d?.success) return;
        if (d.enabled && d.messages?.length) {
          // Admin custom announcements first, then default boutique info
          setMsgs([...d.messages, ...DEFAULT_MESSAGES]);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const renderGroup = (keyPrefix: string) => (
    <div key={keyPrefix} className="flex items-center shrink-0 p-0 m-0">
      {msgs.map((m, idx) => (
        <span key={`${keyPrefix}-${m.id || idx}`} className="inline-flex items-center shrink-0">
          {m.link ? (
            <Link
              href={m.link}
              className="text-white hover:text-[#f0e86c] transition-colors font-semibold tracking-wider text-[11px] sm:text-xs uppercase whitespace-nowrap cursor-pointer hover:underline underline-offset-2"
            >
              {m.text}
            </Link>
          ) : (
            <span className="text-white font-semibold tracking-wider text-[11px] sm:text-xs uppercase whitespace-nowrap">
              {m.text}
            </span>
          )}

          {/* Equal spacing around every single rotating flower */}
          <span className="inline-flex items-center justify-center px-4 sm:px-5 select-none shrink-0">
            <span
              className="text-[#f0e86c] text-xs sm:text-sm inline-block opacity-90 drop-shadow-xs"
              style={{ animation: "zuhiSpin 6s linear infinite" }}
              title="Zuhi Flower"
            >
              ✿
            </span>
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <div className="w-full overflow-hidden relative select-none py-1">
      <div className="marquee-track flex items-center will-change-transform !gap-0 !p-0 !m-0">
        {renderGroup("track1")}
        {renderGroup("track2")}
      </div>
    </div>
  );
};
