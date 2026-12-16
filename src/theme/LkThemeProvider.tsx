"use client";

/**
 * Root Astryx theme provider for LK Honey.
 *
 * - Wires the BUILT `lk-honey` theme (src/astryx-themes.ts imports the built JS
 *   and its CSS), so tokens and component overrides are in static CSS at first
 *   paint: no runtime <style> injection, no hydration flash.
 * - Light mode is the brand default. The root layout also renders
 *   `<html data-theme="light" data-astryx-theme="lk-honey">` so server HTML
 *   matches what <Theme> syncs on the client.
 * - Theme renders a `display: contents` wrapper, so the body's flex column is
 *   unaffected.
 */
import type { ReactNode } from "react";
import { Theme } from "@astryxdesign/core/theme";
import { themes, defaultThemeSlug } from "@/astryx-themes";

export function LkThemeProvider({ children }: { children: ReactNode }) {
  return (
    <Theme theme={themes[defaultThemeSlug]} mode="light">
      {children}
    </Theme>
  );
}

export default LkThemeProvider;
