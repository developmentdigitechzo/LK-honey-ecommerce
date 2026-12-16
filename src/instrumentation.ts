/**
 * Starts the WhatsApp automation worker inside the Node server.
 * The Node-only code lives in instrumentation-node.ts (Next.js pattern), so dev mode and the Edge build don't break.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./instrumentation-node");
  }
}
