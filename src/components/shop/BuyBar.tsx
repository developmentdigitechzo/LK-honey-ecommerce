"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export interface BuyBarProps {
  /** Left side: what will be bought or paid (pack, price, total, step). */
  summary: React.ReactNode;
  /** The one main action of the screen. */
  action: React.ReactNode;
  isShown?: boolean;
  /** Where the bar rests: above the phone tab bar, or at the very bottom (checkout hides the tab bar). */
  edge?: "tabbar" | "screen";
  testId?: string;
  /** Render where it is written (checkout, where nothing floats), keeping the button inside its section. */
  inPlace?: boolean;
}

/** Phone action bar in the thumb zone (hidden from lg up, where the inline button is always in reach). */
export function BuyBar({ summary, action, isShown = true, edge = "tabbar", testId, inPlace = false }: BuyBarProps) {
  // Rendered beside the page, not inside it: the page wrapper's fade creates a stacking context that would let the
  // floating helper button sit on top of the bar. Stays inside the theme element so tokens still apply.
  const [host, setHost] = useState<Element | null>(null);
  useEffect(() => setHost(document.getElementById("main")?.closest("[data-astryx-theme]") ?? document.body), []);
  const bar = (
    <div
      // Above the floating helper button (z-40) so nothing covers the main action.
      className={`fixed inset-x-0 z-[45] border-t border-border bg-surface px-4 shadow-high transition-[transform,opacity] duration-fast ease-standard motion-reduce:transition-none lg:hidden ${
        edge === "tabbar" ? "bottom-[calc(4rem+env(safe-area-inset-bottom))] py-3" : "bottom-0 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3"
      } ${isShown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}
      inert={!isShown}
      data-testid={testId}
    >
      <div className="mx-auto flex max-w-xl flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex min-w-[min(100%,6.5rem)] flex-1 flex-col">{summary}</div>
        <div className="min-w-[min(100%,10rem)] flex-1">{action}</div>
      </div>
    </div>
  );

  if (inPlace) return bar;
  return host ? createPortal(bar, host) : null;
}
