"use client";

import { useEffect } from "react";

/**
 * Warns before the person loses unsaved edits.
 *  - refresh / close tab: the browser's own beforeunload prompt;
 *  - in-app navigation (sidebar, tab bar, "Back" links): Next.js client-side links never fire beforeunload,
 *    so internal link clicks are intercepted and confirmed first.
 * (The browser's own Back button is not covered; Next.js App Router exposes no hook for it.)
 */
export function useUnsavedGuard(dirty: boolean, message = "You have unsaved changes. Leave this page and lose them?") {
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      let url: URL;
      try {
        url = new URL(a.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      if (!window.confirm(message)) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, message]);
}
