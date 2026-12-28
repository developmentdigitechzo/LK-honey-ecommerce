/**
 * Production site-URL guard, shared by next.config.mjs (build) and src/instrumentation.ts (server start).
 * Plain CommonJS on purpose, so the Next config (ESM), the instrumentation hook and the tests can all load it.
 *
 * NEXT_PUBLIC_APP_URL is inlined into the client bundle at BUILD time and prerendered into every canonical link,
 * Open Graph tag, JSON-LD block and the sitemap. A production build without it would bake http://localhost:3000
 * into all of them, so the build fails; the server also refuses to start (once, not on every request).
 * ALLOW_LOCALHOST_SITE_URL=1 is the explicit opt-out (local production smoke tests, CI builds).
 */
const SITE_URL_MESSAGE =
  "NEXT_PUBLIC_APP_URL is not set. Set it to the public https URL of the store (for example https://yourdomain.in) before building or running in production. " +
  "For a local production test only, set ALLOW_LOCALHOST_SITE_URL=1.";

/** Returns the problem text, or null when the environment is fine. */
function siteUrlProblem(env) {
  if (env.NODE_ENV !== "production") return null;
  if ((env.NEXT_PUBLIC_APP_URL || "").trim()) return null;
  if (env.ALLOW_LOCALHOST_SITE_URL === "1") return null;
  return SITE_URL_MESSAGE;
}

module.exports = { siteUrlProblem, SITE_URL_MESSAGE };
