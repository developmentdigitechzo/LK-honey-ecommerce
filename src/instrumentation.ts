/**
 * Starts the WhatsApp automation worker inside the Node server.
 * The Node-only code lives in instrumentation-node.ts (Next.js pattern), so dev mode and the Edge build don't break.
 *
 * Also the one place for start-up checks (they run once per server start, not per request):
 *  - production without NEXT_PUBLIC_APP_URL: refuse to start (unless ALLOW_LOCALHOST_SITE_URL=1);
 *  - production without a trusted client-IP source: one warning (the admin login then uses per-email lockout only).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // `next build` also loads this hook while collecting page data: the build check lives in next.config.mjs.
    if (process.env.NEXT_PHASE !== "phase-production-build") {
      const { siteUrlProblem } = await import("./config/site-url-check");
      const problem = siteUrlProblem(process.env);
      if (problem) {
        console.error(`[config] ${problem}`);
        throw new Error(problem);
      }
      const { warnIfNoTrustedIpSource } = await import("./lib/rate-limit");
      warnIfNoTrustedIpSource();
    }
    await import("./instrumentation-node");
  }
}
