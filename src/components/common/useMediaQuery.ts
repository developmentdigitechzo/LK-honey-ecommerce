"use client";

import { useCallback, useSyncExternalStore } from "react";

/** True when the query matches. `serverValue` is used for SSR and the first hydration pass. */
export function useMediaQuery(query: string, serverValue = false): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => serverValue);
}

/** Tailwind `lg`: where the bottom tab bar gives way to the full header. */
export const DESKTOP_QUERY = "(min-width: 1024px)";
